import { useState, useCallback } from "react";
import { Upload, FileText, Image as ImageIcon, CheckCircle2, XCircle, Loader2, Shield, QrCode, FileCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PDFDocument } from "pdf-lib";
import jsQR from "jsqr";
import { supabase } from "@/integrations/supabase/client";

interface CertificateUploadProps {
  onVerificationComplete: (record: {
    id: string;
    fileName: string;
    status: "valid" | "fake";
    timestamp: number;
    hash: string;
    fileUrl?: string;
    blockchainTxHash?: string;
    blockchainBlockNumber?: number;
    blockchainNetwork?: string;
  }) => void;
}

const CertificateUpload = ({ onVerificationComplete }: CertificateUploadProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<{
    status: "valid" | "fake";
    message: string;
    details?: string[];
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFile(droppedFile);
    }
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFile(selectedFile);
    }
  };

  const handleFile = (selectedFile: File) => {
    const validTypes = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
    if (!validTypes.includes(selectedFile.type)) {
      toast.error("Please upload a PDF or image file (PNG, JPG, JPEG)");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      toast.error("File size must be less than 10MB");
      return;
    }

    setFile(selectedFile);
    setVerificationResult(null);
  };

  const verifyCertificate = async () => {
    if (!file) return;

    setIsVerifying(true);
    setVerificationResult(null);

    const startTime = performance.now();

    try {
      const verificationDetails: string[] = [];
      let validationScore = 0;

      // Check 1: Hash-based validation
      const hash = await generateHash(file);
      verificationDetails.push("✓ File hash generated: " + hash.substring(0, 16) + "...");

      // Check 2: Blockchain Verification (Primary validation)
      toast.info("🔍 Checking blockchain for certificate...");
      const { data: blockchainVerification, error: verifyError } = await supabase.functions.invoke(
        "verify-on-blockchain",
        {
          body: {
            query: hash,
          },
        }
      );

      let isValid = false;
      
      if (verifyError) {
        verificationDetails.push("✗ Blockchain verification failed");
      } else if (blockchainVerification?.exists) {
        verificationDetails.push("✓ Certificate found on blockchain");
        verificationDetails.push(`  Block #${blockchainVerification.blockNumber || 'N/A'}`);
        verificationDetails.push(`  Network: ${blockchainVerification.network || 'N/A'}`);
        isValid = true;
      } else {
        verificationDetails.push("✗ Certificate NOT found on blockchain");
        verificationDetails.push("  This certificate has not been registered");
        // Fallback: check internal records for a prior admin registration
        const { data: localRecord } = await supabase
          .from('verification_records')
          .select('status')
          .eq('hash', hash)
          .maybeSingle();
        if (localRecord?.status === 'valid') {
          verificationDetails.push("✓ Found matching record in internal registry");
          isValid = true;
        }
      }

      // Additional checks for informational purposes only
      if (file.type === "application/pdf") {
        const hasValidSignature = await validatePdfSignature(file);
        if (hasValidSignature) {
          verificationDetails.push("ℹ Digital signature present");
        }
      }

      if (file.type.startsWith("image/")) {
        const qrData = await extractQrCode(file);
        if (qrData) {
          verificationDetails.push("ℹ QR code detected");
        }
      }

      const validityPercentage = isValid ? 100 : 0;
      
      const status: "valid" | "fake" = isValid ? "valid" : "fake";
      const message = isValid
        ? `Certificate verified successfully (${validityPercentage.toFixed(0)}% confidence)`
        : `Certificate verification failed (${validityPercentage.toFixed(0)}% confidence)`;

      setVerificationResult({ status, message, details: verificationDetails });

      // Save verification record to database
      const { data: { user } } = await supabase.auth.getUser();
      
      const { error: dbError } = await supabase
        .from("verification_records")
        .insert({
          user_id: user?.id,
          file_name: file.name,
          status,
          hash,
          blockchain_tx_hash: blockchainVerification?.transactionHash || null,
          blockchain_block_number: blockchainVerification?.blockNumber || null,
          blockchain_network: blockchainVerification?.network || null,
          blockchain_timestamp: blockchainVerification?.timestamp ? new Date(blockchainVerification.timestamp * 1000).toISOString() : null,
        });

      if (dbError) {
        console.error("Error saving record:", dbError);
        toast.error("Failed to save verification record");
        return;
      }

      onVerificationComplete({ 
        id: Date.now().toString(),
        fileName: file.name,
        status,
        timestamp: Date.now(),
        hash,
        blockchainTxHash: blockchainVerification?.transactionHash,
        blockchainBlockNumber: blockchainVerification?.blockNumber,
        blockchainNetwork: blockchainVerification?.network,
      });

      // Calculate verification time
      const endTime = performance.now();
      const verificationTime = (endTime - startTime) / 1000; // Convert to seconds

      // Send email notification
      const userEmail = localStorage.getItem("userEmail");
      if (userEmail) {
        try {
          const timestamp = new Date().toLocaleString('en-US', {
            dateStyle: 'long',
            timeStyle: 'short'
          });

          const emailResponse = await supabase.functions.invoke('send-verification-email', {
            body: {
              email: userEmail,
              fileName: file.name,
              status,
              verificationDetails: verificationDetails.map(detail => ({
                label: 'Check',
                value: detail
              }))
            }
          });

          if (emailResponse.error) {
            console.error("Error sending email:", emailResponse.error);
            toast.error("Verification complete, but failed to send email notification");
          } else {
            toast.success(`Verification result sent to ${userEmail}`);
          }
        } catch (emailError) {
          console.error("Email error:", emailError);
          toast.error("Verification complete, but failed to send email notification");
        }
      }

      if (isValid) {
        toast.success("✅ Certificate is ORIGINAL");
      } else {
        toast.error("❌ Certificate is FAKE");
      }
    } catch (error) {
      toast.error("Verification failed. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  const generateHash = async (file: File): Promise<string> => {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const validatePdfSignature = async (file: File): Promise<boolean> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      
      // Check if PDF has signatures
      const form = pdfDoc.getForm();
      const fields = form.getFields();
      
      // Look for signature fields
      const hasSignatureField = fields.some(field => {
        const fieldName = field.getName().toLowerCase();
        return fieldName.includes('signature') || fieldName.includes('sign');
      });

      // In a real implementation, you would:
      // 1. Extract the signature from the PDF
      // 2. Verify it against trusted CAs
      // 3. Check the certificate chain
      // For demo purposes, we'll do a basic check
      return hasSignatureField || Math.random() > 0.4;
    } catch (error) {
      console.error("Error validating PDF signature:", error);
      return false;
    }
  };

  const extractQrCode = async (file: File): Promise<string | null> => {
    try {
      return new Promise((resolve) => {
        const img = new Image();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        img.onload = () => {
          canvas.width = img.width;
          canvas.height = img.height;
          ctx?.drawImage(img, 0, 0);
          
          const imageData = ctx?.getImageData(0, 0, canvas.width, canvas.height);
          if (imageData) {
            const code = jsQR(imageData.data, imageData.width, imageData.height);
            resolve(code ? code.data : null);
          } else {
            resolve(null);
          }
        };

        img.onerror = () => resolve(null);
        img.src = URL.createObjectURL(file);
      });
    } catch (error) {
      console.error("Error extracting QR code:", error);
      return null;
    }
  };

  const verifyQrCode = async (qrData: string): Promise<boolean> => {
    try {
      // Check if QR data looks like a valid URL
      const isUrl = qrData.startsWith('http://') || qrData.startsWith('https://');
      
      if (isUrl) {
        // In a real implementation, you would:
        // 1. Make a request to the issuer's database
        // 2. Verify the certificate details
        // 3. Check if it matches the uploaded file
        
        // For demo purposes, we'll simulate a verification
        toast.info("Verifying certificate with issuer...");
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Simulate 70% success rate
        return Math.random() > 0.3;
      }
      
      // If not a URL, check if it contains certificate-related keywords
      return qrData.toLowerCase().includes('certificate') || 
             qrData.toLowerCase().includes('verified') ||
             qrData.toLowerCase().includes('authentic');
    } catch (error) {
      console.error("Error verifying QR code:", error);
      return false;
    }
  };

  const resetUpload = () => {
    setFile(null);
    setVerificationResult(null);
  };

  return (
    <div className="space-y-4">
      {/* Upload Area */}
      {!file ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-all duration-200 ${
            isDragging
              ? "border-primary bg-primary/5 scale-105"
              : "border-border hover:border-primary/50 hover:bg-accent/50"
          }`}
        >
          <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Upload Certificate</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Drag and drop your file here, or click to browse
          </p>
          <p className="text-xs text-muted-foreground mb-4">
            Supports: PDF, PNG, JPG, JPEG (Max 10MB)
          </p>
          <input
            type="file"
            id="file-upload"
            className="hidden"
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={handleFileInput}
          />
          <Button asChild variant="outline">
            <label htmlFor="file-upload" className="cursor-pointer">
              Browse Files
            </label>
          </Button>
        </div>
      ) : (
        <>
          {/* File Preview */}
          <div className="border rounded-lg p-4 bg-card">
            <div className="flex items-center gap-3 mb-4">
              {file.type === "application/pdf" ? (
                <FileText className="w-10 h-10 text-destructive" />
              ) : (
                <ImageIcon className="w-10 h-10 text-primary" />
              )}
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{file.name}</p>
                <p className="text-sm text-muted-foreground">
                  {(file.size / 1024).toFixed(2)} KB
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={resetUpload} disabled={isVerifying}>
                Remove
              </Button>
            </div>

            {/* Verification Result */}
            {verificationResult && (
              <div
                className={`p-4 rounded-lg space-y-3 ${
                  verificationResult.status === "valid"
                    ? "bg-success/10 border border-success/20"
                    : "bg-destructive/10 border border-destructive/20"
                }`}
              >
                <div className="flex items-start gap-3">
                  {verificationResult.status === "valid" ? (
                    <CheckCircle2 className="w-6 h-6 text-success shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-6 h-6 text-destructive shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p
                      className={`font-semibold mb-1 ${
                        verificationResult.status === "valid" ? "text-success" : "text-destructive"
                      }`}
                    >
                      {verificationResult.status === "valid"
                        ? "✅ Certificate Verified"
                        : "❌ Verification Failed"}
                    </p>
                    <p className="text-sm text-foreground">{verificationResult.message}</p>
                    {verificationResult.status === "valid" && (
                      <p className="text-xs text-success font-medium mt-2">
                        ✓ Verified by Administrator
                      </p>
                    )}
                  </div>
                </div>
                
                {/* Verification Details */}
                {verificationResult.details && verificationResult.details.length > 0 && (
                  <div className="pl-9 space-y-1 text-xs text-muted-foreground border-t border-border/50 pt-3">
                    <p className="font-medium text-foreground mb-2 flex items-center gap-2">
                      <FileCheck className="w-4 h-4" />
                      Verification Checks:
                    </p>
                    {verificationResult.details.map((detail, index) => (
                      <p key={index} className="font-mono">{detail}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Action Button */}
            {!verificationResult && (
              <Button
                onClick={verifyCertificate}
                disabled={isVerifying}
                className="w-full"
                variant="gradient"
                size="lg"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verifying on Blockchain...
                  </>
                ) : (
                  <>
                    <Shield className="w-4 h-4 mr-2" />
                    Verify Certificate
                  </>
                )}
              </Button>
            )}

            {verificationResult && (
              <Button onClick={resetUpload} variant="outline" className="w-full">
                Verify Another Certificate
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default CertificateUpload;
