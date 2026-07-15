import "https://deno.land/x/xhr@0.3.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { ethers } from "npm:ethers@6.13.4";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const CONTRACT_ABI = [
  "function getCertificate(uint256 certificateId) public view returns (bytes32 certificateHash, string memory fileName, address issuer, uint256 timestamp, bool exists)",
  "function verifyCertificateHash(bytes32 certificateHash) public view returns (bool exists, uint256 certificateId)",
  "event CertificateStored(uint256 indexed certificateId, bytes32 indexed certificateHash, string fileName, address indexed issuer, uint256 timestamp)"
];

const RPC_URL = Deno.env.get('BLOCKCHAIN_RPC_URL') || 'https://rpc-amoy.polygon.technology';
const CONTRACT_ADDRESS = Deno.env.get('CERTIFICATE_CONTRACT_ADDRESS') || '';

// Input validation schema
const VerifyRequestSchema = z.object({
  query: z.string()
    .min(1, "Query cannot be empty")
    .describe('Certificate hash or transaction hash')
});

type VerifyRequest = z.infer<typeof VerifyRequestSchema>;

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    
    // Validate input
    const validatedData: VerifyRequest = VerifyRequestSchema.parse(body);
    const { query } = validatedData;

    // If blockchain is not configured, check internal registry (service role)
    if (!CONTRACT_ADDRESS) {
      console.log('Blockchain not configured, checking internal registry');
      const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
      const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
      if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
        const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        const { data, error } = await admin
          .from('verification_records')
          .select('file_name, blockchain_tx_hash, blockchain_block_number, blockchain_network, blockchain_timestamp, status')
          .eq('hash', query)
          .eq('status', 'valid')
          .maybeSingle();
        if (data && !error) {
          return new Response(JSON.stringify({
            exists: true,
            certificateHash: query,
            fileName: data.file_name,
            issuer: 'internal-registry',
            timestamp: data.blockchain_timestamp || new Date().toISOString(),
            transactionHash: data.blockchain_tx_hash,
            blockNumber: data.blockchain_block_number,
            network: data.blockchain_network || 'internal'
          }), { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders }});
        }
      }
      return new Response(JSON.stringify({ exists: false, message: 'Not found in internal registry' }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const provider = new ethers.JsonRpcProvider(RPC_URL);
    const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);

    let certificateData: any = null;
    let transactionHash = "";
    let blockNumber = 0;

    // Check if query is a transaction hash
    if (query.startsWith('0x') && query.length === 66) {
      try {
        const receipt = await provider.getTransactionReceipt(query);
        if (!receipt) {
          return new Response(JSON.stringify({ exists: false }), {
            status: 200,
            headers: { "Content-Type": "application/json", ...corsHeaders },
          });
        }

        transactionHash = query;
        blockNumber = receipt.blockNumber ?? 0;

        const event = receipt.logs
          .map((log: any) => {
            try {
              return contract.interface.parseLog(log);
            } catch {
              return null;
            }
          })
          .find((e: any) => e && e.name === 'CertificateStored');

        if (event) {
          const certificateId = event.args[0];
          const result = await contract.getCertificate(certificateId);
          
          certificateData = {
            exists: result.exists,
            certificateHash: result.certificateHash,
            fileName: result.fileName,
            issuer: result.issuer,
            timestamp: new Date(Number(result.timestamp) * 1000).toISOString(),
            transactionHash: query,
            blockNumber: receipt.blockNumber,
            network: 'polygon-amoy'
          };
        }
      } catch (txError) {
        console.error("Error fetching transaction:", txError);
      }
    }

    // Fallback: verify using certificate hash directly
    if (!certificateData) {
      console.log("Searching by certificate hash");
      try {
        const [exists, certificateId] = await contract.verifyCertificateHash(query);
        if (exists) {
          const [certHash, fileName, timestamp, issuer] = await contract.getCertificate(certificateId);
          certificateData = {
            certificateHash: certHash,
            fileName,
            timestamp: Number(timestamp),
            issuer,
            blockNumber: 0,
            transactionHash: "Search by transaction hash for full details",
          };
        }
      } catch (hashError) {
        console.error("Error searching by certificate hash:", hashError);
      }
    }

    if (certificateData) {
      return new Response(
        JSON.stringify({ exists: true, ...certificateData, network: "polygon-amoy" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    return new Response(JSON.stringify({ exists: false }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error verifying on blockchain:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message || "Failed to verify on blockchain" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
