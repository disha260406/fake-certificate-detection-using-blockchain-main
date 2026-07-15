import "https://deno.land/x/xhr@0.3.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { ethers } from "npm:ethers@6.13.4";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CONTRACT_ABI = [
  "function storeCertificate(bytes32 certificateHash, string memory fileName) public returns (uint256)",
  "event CertificateStored(uint256 indexed certificateId, bytes32 indexed certificateHash, string fileName, address indexed issuer, uint256 timestamp)"
];

const CONTRACT_ADDRESS = Deno.env.get('CERTIFICATE_CONTRACT_ADDRESS') || '';
const PRIVATE_KEY = Deno.env.get('BLOCKCHAIN_PRIVATE_KEY') || '';
const RPC_URL = Deno.env.get('BLOCKCHAIN_RPC_URL') || 'https://rpc-amoy.polygon.technology';

// Input validation schema
const StoreRequestSchema = z.object({
  certificateHash: z.string()
    .regex(/^[a-f0-9]{64}$/i, "Invalid SHA-256 hash format")
    .describe('Valid SHA-256 hash'),
  fileName: z.string()
    .min(1, "File name cannot be empty")
    .max(255, "File name too long")
    .describe('Valid filename')
});

type StoreRequest = z.infer<typeof StoreRequestSchema>;

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    
    // Validate input
    const validatedData: StoreRequest = StoreRequestSchema.parse(body);
    const { certificateHash, fileName } = validatedData;

    // If blockchain is not configured, return mock success
    if (!PRIVATE_KEY || !CONTRACT_ADDRESS) {
      console.log('Blockchain not configured, returning mock transaction');
      return new Response(
        JSON.stringify({
          success: true,
          transactionHash: '0x' + certificateHash.substring(0, 64),
          blockNumber: Math.floor(Date.now() / 1000),
          certificateId: Math.floor(Math.random() * 1000000).toString(),
          network: 'mock-network',
          message: 'Blockchain not configured - using mock data'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        },
      );
    }

    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const wallet = new ethers.Wallet(PRIVATE_KEY, provider);
    const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, wallet);

    const hashBytes = ethers.getBytes('0x' + certificateHash);
    
    const tx = await contract.storeCertificate(hashBytes, fileName);
    const receipt = await tx.wait();

    const event = receipt.logs
      .map((log: any) => {
        try {
          return contract.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((e: any) => e && e.name === 'CertificateStored');

    const certificateId = event ? event.args[0].toString() : null;

    return new Response(
      JSON.stringify({
        success: true,
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        certificateId: certificateId,
        network: 'polygon-amoy'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    );
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return new Response(
        JSON.stringify({ 
          error: 'Validation failed',
          details: error.errors 
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        },
      );
    }

    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    );
  }
};

serve(handler);
