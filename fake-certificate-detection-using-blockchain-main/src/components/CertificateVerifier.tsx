import { useState } from "react";
import { Search, Shield, CheckCircle2, XCircle, Loader2, Hash, Calendar, User, FileText, ExternalLink, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface BlockchainCertificate {
  certificateHash: string;
  fileName: string;
  timestamp: number;
  issuer: string;
  blockNumber: number;
  transactionHash: string;
  network: string;
  exists: boolean;
}

const CertificateVerifier = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<BlockchainCertificate | null>(null);
  const [notFound, setNotFound] = useState(false);

  const verifyOnBlockchain = async () => {
    if (!searchQuery.trim()) {
      toast.error("Please enter a certificate hash or transaction hash");
      return;
    }

    setIsVerifying(true);
    setVerificationResult(null);
    setNotFound(false);

    try {
      // Call the blockchain verification edge function
      const { data, error } = await supabase.functions.invoke("verify-on-blockchain", {
        body: { query: searchQuery.trim() },
      });

      if (error) {
        console.error("Verification error:", error);
        toast.error("Failed to verify on blockchain");
        return;
      }

      if (data.exists) {
        setVerificationResult(data);
        toast.success("✅ Certificate found on blockchain!");
      } else {
        setNotFound(true);
        toast.error("❌ Certificate not found on blockchain");
      }
    } catch (error) {
      console.error("Verification error:", error);
      toast.error("Verification failed. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatAddress = (address: string) => {
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
  };

  return (
    <div className="space-y-6">
      {/* Search Section */}
      <Card className="p-6">
        <div className="space-y-4">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 mb-2">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-2xl font-bold">Verify Certificate on Blockchain</h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              Enter the certificate hash or blockchain transaction hash to verify authenticity and retrieve certificate details
            </p>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Enter certificate hash or transaction hash..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && verifyOnBlockchain()}
                className="h-12"
              />
            </div>
            <Button
              onClick={verifyOnBlockchain}
              disabled={isVerifying || !searchQuery.trim()}
              size="lg"
              variant="gradient"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 mr-2" />
                  Verify
                </>
              )}
            </Button>
          </div>
        </div>
      </Card>

      {/* Verification Result - Certificate Found */}
      {verificationResult && (
        <Card className="p-6 border-success/50 bg-success/5">
          <div className="space-y-6">
            {/* Status Header */}
            <div className="flex items-center gap-3 pb-4 border-b">
              <div className="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-success" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-success">Certificate Verified</h3>
                <p className="text-sm text-muted-foreground">This certificate is authentic and recorded on blockchain</p>
              </div>
            </div>

            {/* Certificate Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* File Name */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FileText className="w-4 h-4" />
                  <span className="font-medium">File Name</span>
                </div>
                <p className="text-sm font-mono bg-background px-3 py-2 rounded break-all">
                  {verificationResult.fileName}
                </p>
              </div>

              {/* Issuer Address */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="w-4 h-4" />
                  <span className="font-medium">Issuer Address</span>
                </div>
                <p className="text-sm font-mono bg-background px-3 py-2 rounded">
                  {formatAddress(verificationResult.issuer)}
                </p>
              </div>

              {/* Timestamp */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span className="font-medium">Issue Date</span>
                </div>
                <p className="text-sm font-mono bg-background px-3 py-2 rounded">
                  {formatDate(verificationResult.timestamp)}
                </p>
              </div>

              {/* Block Number */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span className="font-medium">Block Number</span>
                </div>
                <p className="text-sm font-mono bg-background px-3 py-2 rounded">
                  #{verificationResult.blockNumber}
                </p>
              </div>
            </div>

            {/* Certificate Hash */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Hash className="w-4 h-4" />
                <span className="font-medium">Certificate Hash (Digital Signature)</span>
              </div>
              <p className="text-xs font-mono bg-background px-3 py-2 rounded break-all">
                {verificationResult.certificateHash}
              </p>
            </div>

            {/* Transaction Hash */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Hash className="w-4 h-4" />
                <span className="font-medium">Transaction Hash</span>
              </div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-mono bg-background px-3 py-2 rounded break-all flex-1">
                  {verificationResult.transactionHash}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const explorerUrl = verificationResult.network === 'polygon-mumbai' 
                      ? `https://mumbai.polygonscan.com/tx/${verificationResult.transactionHash}`
                      : `https://polygonscan.com/tx/${verificationResult.transactionHash}`;
                    window.open(explorerUrl, '_blank');
                  }}
                >
                  <ExternalLink className="w-4 h-4 mr-1" />
                  View on Explorer
                </Button>
              </div>
            </div>

            {/* Chain of Trust Info */}
            <div className="bg-primary/5 p-4 rounded-lg border border-primary/20">
              <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                Chain of Trust Verified
              </h4>
              <ul className="text-xs space-y-1 text-muted-foreground">
                <li>✓ Certificate is part of continuous blockchain chain</li>
                <li>✓ Digital signature matches blockchain record</li>
                <li>✓ Timestamp is immutable and verified</li>
                <li>✓ Issuer address is recorded on {verificationResult.network.toUpperCase()}</li>
              </ul>
            </div>
          </div>
        </Card>
      )}

      {/* Not Found Result */}
      {notFound && (
        <Card className="p-6 border-destructive/50 bg-destructive/5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-destructive/20 flex items-center justify-center">
              <XCircle className="w-6 h-6 text-destructive" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-destructive">Certificate Not Found</h3>
              <p className="text-sm text-muted-foreground">
                This certificate could not be found on the blockchain. It may be fake or not yet registered.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* How to Verify Section */}
      {!verificationResult && !notFound && (
        <Card className="p-6 bg-muted/50">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5" />
            How to Verify a Certificate
          </h3>
          <ol className="space-y-3 text-sm text-muted-foreground">
            <li className="flex gap-2">
              <span className="font-bold text-primary">1.</span>
              <span>Obtain the certificate hash or transaction hash from the certificate holder or issuer</span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-primary">2.</span>
              <span>Enter the hash in the search field above</span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-primary">3.</span>
              <span>Review the blockchain record including digital signature, timestamp, and issuer details</span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-primary">4.</span>
              <span>Verify the chain of trust to confirm authenticity</span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold text-primary">5.</span>
              <span>Optionally view the transaction on the blockchain explorer for additional verification</span>
            </li>
          </ol>
        </Card>
      )}
    </div>
  );
};

export default CertificateVerifier;
