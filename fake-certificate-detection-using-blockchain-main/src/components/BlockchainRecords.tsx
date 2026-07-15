import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle, FileText, Calendar, Hash, Download, ExternalLink, Shield } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";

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

interface BlockchainRecordsProps {
  records: VerificationRecord[];
}

const BlockchainRecords = ({ records }: BlockchainRecordsProps) => {
  if (records.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-4 flex items-center justify-center">
          <FileText className="w-8 h-8 text-muted-foreground" />
        </div>
        <p className="text-muted-foreground">No verification records yet</p>
        <p className="text-sm text-muted-foreground mt-1">
          Upload a certificate to see blockchain records
        </p>
      </div>
    );
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <ScrollArea className="h-[500px] pr-4">
      <div className="space-y-4">
        {records.map((record, index) => (
          <Card key={record.id} className="p-4 hover:shadow-md transition-shadow">
            <div className="space-y-3">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  {record.status === "valid" ? (
                    <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5 text-success" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
                      <XCircle className="w-5 h-5 text-destructive" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{record.fileName}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Calendar className="w-3 h-3 text-muted-foreground" />
                      <p className="text-xs text-muted-foreground">
                        {formatDate(record.timestamp)}
                      </p>
                    </div>
                  </div>
                </div>
                <Badge
                  variant={record.status === "valid" ? "default" : "destructive"}
                  className={
                    record.status === "valid"
                      ? "bg-success hover:bg-success/90"
                      : ""
                  }
                >
                  {record.status === "valid" ? "Valid" : "Fake"}
                </Badge>
              </div>

              {/* Blockchain Details */}
              <div className="space-y-2 pt-2 border-t">
                {record.fileUrl && (
                  <div className="mb-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => window.open(record.fileUrl, '_blank')}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      View Certificate
                    </Button>
                  </div>
                )}
                
                {/* Real Blockchain Transaction */}
                {record.blockchainTxHash && (
                  <div className="space-y-2 p-2 bg-primary/5 rounded-lg">
                    <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                      <Shield className="w-4 h-4" />
                      <span>Verified on Blockchain</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Hash className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          Transaction Hash
                        </p>
                        <p className="text-xs font-mono bg-background px-2 py-1 rounded break-all">
                          {record.blockchainTxHash}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() => {
                          const network = record.blockchainNetwork || 'polygon-mumbai';
                          const explorerUrl = network === 'polygon-mumbai' 
                            ? `https://mumbai.polygonscan.com/tx/${record.blockchainTxHash}`
                            : `https://polygonscan.com/tx/${record.blockchainTxHash}`;
                          window.open(explorerUrl, '_blank');
                        }}
                      >
                        <ExternalLink className="w-3 h-3 mr-1" />
                        View on {record.blockchainNetwork?.toUpperCase() || 'POLYGON'} Explorer
                      </Button>
                    </div>
                    {record.blockchainBlockNumber && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium">Block #{record.blockchainBlockNumber}</span>
                        <span>•</span>
                        <span>Network: {record.blockchainNetwork || 'Polygon Mumbai'}</span>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Certificate Hash */}
                <div className="flex items-start gap-2">
                  <Hash className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-muted-foreground mb-1">
                      Certificate Hash
                    </p>
                    <p className="text-xs font-mono bg-muted px-2 py-1 rounded break-all">
                      {record.hash.substring(0, 32)}...
                    </p>
                  </div>
                </div>
                
                {!record.blockchainTxHash && (
                  <div className="text-xs text-muted-foreground italic">
                    ⚠️ Not yet stored on blockchain
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </ScrollArea>
  );
};

export default BlockchainRecords;
