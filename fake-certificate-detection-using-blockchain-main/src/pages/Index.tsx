import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Shield, CheckCircle2, Lock, Database, ArrowRight, Search, ShieldCheck } from "lucide-react";
import CertificateVerifier from "@/components/CertificateVerifier";

const Index = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-hero">
      {/* Header with Admin Access */}
      <div className="container mx-auto px-4 py-4">
        <div className="flex justify-end">
          <Button
            onClick={() => navigate("/admin")}
            variant="outline"
            size="sm"
          >
            <ShieldCheck className="w-4 h-4 mr-2" />
            Admin Panel
          </Button>
        </div>
      </div>

      {/* Hero Section */}
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto text-center space-y-8 animate-slide-up">
          {/* Logo */}
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-primary shadow-glow mb-6">
            <Shield className="w-12 h-12 text-primary-foreground" />
          </div>

          {/* Title */}
          <h1 className="text-5xl md:text-6xl font-bold text-foreground leading-tight">
            Blockchain Certificate
            <br />
            <span className="bg-gradient-primary bg-clip-text text-transparent">
              Verification System
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Authenticate certificates with cutting-edge blockchain technology. 
            Detect fake credentials instantly and maintain an immutable verification record.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
            <Button
              onClick={() => navigate("/login")}
              size="lg"
              variant="gradient"
              className="text-lg px-8"
            >
              Upload & Verify
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
            <Button
              onClick={() => {
                document.getElementById('verifier-section')?.scrollIntoView({ 
                  behavior: 'smooth' 
                });
              }}
              size="lg"
              variant="outline"
              className="text-lg px-8"
            >
              <Search className="w-5 h-5 mr-2" />
              Verify Existing Certificate
            </Button>
          </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12">
            <div className="bg-card p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 rounded-lg bg-success/10 flex items-center justify-center mb-4 mx-auto">
                <CheckCircle2 className="w-6 h-6 text-success" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Instant Verification</h3>
              <p className="text-sm text-muted-foreground">
                Upload and verify certificates in seconds with AI-powered analysis
              </p>
            </div>

            <div className="bg-card p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4 mx-auto">
                <Lock className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Blockchain Security</h3>
              <p className="text-sm text-muted-foreground">
                Immutable records stored on blockchain ensure tamper-proof verification
              </p>
            </div>

            <div className="bg-card p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow">
              <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mb-4 mx-auto">
                <Database className="w-6 h-6 text-accent" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Complete History</h3>
              <p className="text-sm text-muted-foreground">
                Access full verification history and blockchain records anytime
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Certificate Verifier Section */}
      <div id="verifier-section" className="container mx-auto px-4 py-16 scroll-mt-20">
        <CertificateVerifier />
      </div>

      {/* Footer */}
      <footer className="border-t mt-20 py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© 2024 Certificate Verifier. Secured by Blockchain Technology.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
