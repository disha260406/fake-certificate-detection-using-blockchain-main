import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, Shield, AlertCircle, CheckCircle2, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const AdminPanel = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  useEffect(() => {
    checkAuth();
  }, [navigate]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      toast.error("Please login to access admin panel");
      navigate("/login");
      return;
    }

    setUser(session.user);

    // Check admin role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', session.user.id)
      .eq('role', 'admin')
      .single();

    if (!roleData) {
      toast.error("Unauthorized: Admin access required");
      navigate("/dashboard");
      return;
    }

    setIsAdmin(true);
    setIsLoading(false);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validTypes = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
      if (!validTypes.includes(selectedFile.type)) {
        toast.error("Please upload a PDF or image file");
        return;
      }
      setFile(selectedFile);
    }
  };

  const generateHash = async (file: File): Promise<string> => {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const registerCertificate = async () => {
    if (!file || !user) return;

    setIsRegistering(true);

    try {
      // Generate hash
      const hash = await generateHash(file);
      toast.info("📝 Generating certificate hash...");

      // Upload file to storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${hash}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from('certificates')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: true,
        });

      if (uploadError) {
        toast.error("Failed to upload certificate");
        return;
      }

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('certificates')
        .getPublicUrl(fileName);

      // Store certificate hash on blockchain
      toast.info("📦 Registering certificate on blockchain...");
      const { data: blockchainData, error: blockchainError } = await supabase.functions.invoke(
        "store-on-blockchain",
        {
          body: {
            certificateHash: hash,
            fileName: file.name,
          },
        }
      );

      if (blockchainError) {
        toast.error("⚠️ Failed to register on blockchain");
        return;
      }

      // Save record with blockchain data and user_id
      const { error: dbError } = await supabase
        .from("verification_records")
        .insert({
          file_name: file.name,
          status: "valid",
          hash,
          file_url: publicUrl,
          blockchain_tx_hash: blockchainData.transactionHash,
          blockchain_block_number: blockchainData.blockNumber,
          blockchain_network: blockchainData.network,
          blockchain_timestamp: new Date().toISOString(),
          user_id: user.id
        });

      if (dbError) {
        toast.error("Failed to save record");
        return;
      }

      toast.success(`✅ Certificate registered on blockchain! Block #${blockchainData.blockNumber}`);
      setFile(null);
    } catch (error: any) {
      toast.error(error.message || "Failed to register certificate");
    } finally {
      setIsRegistering(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-hero flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Shield className="w-8 h-8 text-primary" />
              <h1 className="text-3xl font-bold">Admin Panel</h1>
            </div>
            <p className="text-muted-foreground">
              Register legitimate certificates on the blockchain
            </p>
          </div>

          {/* Info Card */}
          <Card className="p-6 mb-6 bg-primary/5 border-primary/20">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold mb-2">How Certificate Registration Works:</p>
                <ul className="space-y-1 text-muted-foreground">
                  <li>1. Upload a legitimate certificate (PDF or Image)</li>
                  <li>2. System generates a cryptographic hash</li>
                  <li>3. Hash is stored permanently on the blockchain</li>
                  <li>4. Certificate can now be verified by anyone</li>
                </ul>
              </div>
            </div>
          </Card>

          {/* Upload Area */}
          <Card className="p-8">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Register New Certificate
            </h2>

            {!file ? (
              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
                <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-sm text-muted-foreground mb-4">
                  Upload a legitimate certificate to register on blockchain
                </p>
                <input
                  type="file"
                  id="admin-file-upload"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={handleFileInput}
                />
                <Button asChild variant="outline">
                  <label htmlFor="admin-file-upload" className="cursor-pointer">
                    Browse Files
                  </label>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-4 bg-accent/50 rounded-lg">
                  <CheckCircle2 className="w-6 h-6 text-success" />
                  <div className="flex-1">
                    <p className="font-medium">{file.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(file.size / 1024).toFixed(2)} KB
                    </p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setFile(null)}
                    disabled={isRegistering}
                  >
                    Remove
                  </Button>
                </div>

                <Button
                  onClick={registerCertificate}
                  disabled={isRegistering}
                  className="w-full"
                  variant="gradient"
                  size="lg"
                >
                  {isRegistering ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Registering on Blockchain...
                    </>
                  ) : (
                    <>
                      <Shield className="w-4 h-4 mr-2" />
                      Register on Blockchain
                    </>
                  )}
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
