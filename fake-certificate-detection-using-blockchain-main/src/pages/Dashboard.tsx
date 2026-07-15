import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Upload, LogOut, History, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import CertificateUpload from "@/components/CertificateUpload";
import BlockchainRecords from "@/components/BlockchainRecords";
import { supabase } from "@/integrations/supabase/client";

interface VerificationRecord {
  id: string;
  fileName: string;
  status: "valid" | "fake";
  timestamp: number;
  hash: string;
  fileUrl?: string;
  blockchainTxHash?: string;
  blockchainBlockNumber?: number;
  blockchainNetwork?: string;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [records, setRecords] = useState<VerificationRecord[]>([]);
  const [showRecords, setShowRecords] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    checkAuth();
  }, [navigate]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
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
    
    setIsAdmin(!!roleData);
    
    // Set up auth listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate("/login");
      } else {
        setUser(session.user);
        setTimeout(() => {
          checkAdminRole(session.user.id);
        }, 0);
      }
    });

    fetchRecords();

    return () => subscription.unsubscribe();
  };

  const checkAdminRole = async (userId: string) => {
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .single();
    
    setIsAdmin(!!data);
  };

  const fetchRecords = async () => {
    const { data, error } = await supabase
      .from("verification_records")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Failed to load verification history");
      return;
    }

    if (data) {
      const formattedRecords = data.map((record: any) => ({
        id: record.id,
        fileName: record.file_name,
        status: record.status,
        timestamp: new Date(record.created_at).getTime(),
        hash: record.hash,
        fileUrl: record.file_url,
        blockchainTxHash: record.blockchain_tx_hash,
        blockchainBlockNumber: record.blockchain_block_number,
        blockchainNetwork: record.blockchain_network,
      }));
      setRecords(formattedRecords);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.info("Logged out successfully");
    navigate("/login");
  };

  const handleVerificationComplete = (record: VerificationRecord) => {
    setRecords((prev) => [record, ...prev]);
  };

  return (
    <div className="min-h-screen bg-gradient-hero">
      {/* Header */}
      <header className="bg-card border-b shadow-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow">
              <Shield className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Certificate Verifier</h1>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/admin")}
              >
                Admin Panel
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowRecords(!showRecords)}
            >
              <History className="w-4 h-4 mr-2" />
              Records
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardDescription>Total Verified</CardDescription>
                <CardTitle className="text-3xl">{records.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardDescription className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-success" />
                  Valid Certificates
                </CardDescription>
                <CardTitle className="text-3xl text-success">
                  {records.filter((r) => r.status === "valid").length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardDescription className="flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-destructive" />
                  Fake Certificates
                </CardDescription>
                <CardTitle className="text-3xl text-destructive">
                  {records.filter((r) => r.status === "fake").length}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {/* Upload Section */}
          <Card className="shadow-lg">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Upload className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle>Upload Certificate</CardTitle>
                  <CardDescription>
                    Upload a PDF or image certificate for blockchain verification
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <CertificateUpload onVerificationComplete={handleVerificationComplete} />
            </CardContent>
          </Card>

          {/* Blockchain Records */}
          {showRecords && (
            <Card className="shadow-lg animate-slide-up">
              <CardHeader>
                <CardTitle>Blockchain Records</CardTitle>
                <CardDescription>
                  Complete verification history on the blockchain
                </CardDescription>
              </CardHeader>
              <CardContent>
                <BlockchainRecords records={records} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
