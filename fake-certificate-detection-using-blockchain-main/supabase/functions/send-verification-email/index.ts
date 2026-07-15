import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@4.0.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const EmailRequestSchema = z.object({
  email: z.string().email("Invalid email address"),
  fileName: z.string().min(1).max(255),
  status: z.enum(['valid', 'fake']),
  verificationDetails: z.array(z.object({
    label: z.string(),
    value: z.string()
  })).optional()
});

type VerificationEmailRequest = z.infer<typeof EmailRequestSchema>;

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    
    // Validate input
    const validatedData: VerificationEmailRequest = EmailRequestSchema.parse(body);
    const { email, fileName, status, verificationDetails } = validatedData;

    const isValid = status === 'valid';
    const statusColor = isValid ? '#10b981' : '#ef4444';
    const statusText = isValid ? 'Valid Certificate ✓' : 'Invalid Certificate ✗';
    const statusIcon = isValid ? '✓' : '✗';
    const reason = isValid 
      ? 'This certificate has been verified and is authentic.' 
      : 'This certificate could not be verified or is invalid.';
    const timestamp = new Date().toLocaleString();
    
    // Sanitize HTML content
    const sanitizedFileName = fileName.replace(/[<>]/g, '');
    const detailsHtml = verificationDetails
      ? verificationDetails.map(detail => {
          const sanitizedLabel = detail.label.replace(/[<>]/g, '');
          const sanitizedValue = detail.value.replace(/[<>]/g, '');
          return `<div class="detail-item"><strong>${sanitizedLabel}:</strong> ${sanitizedValue}</div>`;
        }).join('')
      : '<div class="detail-item">Standard verification checks completed</div>';

    const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f9fafb; }
            .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center; color: white; }
            .header h1 { margin: 0; font-size: 28px; font-weight: 700; }
            .status-badge { display: inline-block; margin-top: 20px; padding: 12px 24px; background: rgba(255,255,255,0.2); border-radius: 24px; font-size: 18px; font-weight: 600; backdrop-filter: blur(10px); }
            .content { padding: 40px 30px; }
            .status-box { padding: 24px; border-radius: 8px; margin-bottom: 30px; border: 2px solid ${statusColor}; background: ${statusColor}15; }
            .status-box h2 { margin: 0 0 8px 0; color: ${statusColor}; font-size: 20px; }
            .reason { font-size: 16px; color: #374151; line-height: 1.6; }
            .details-section { background: #f9fafb; padding: 20px; border-radius: 8px; margin: 20px 0; }
            .details-section h3 { margin: 0 0 12px 0; font-size: 16px; color: #1f2937; }
            .detail-item { padding: 8px 0; font-size: 14px; color: #4b5563; border-bottom: 1px solid #e5e7eb; }
            .detail-item:last-child { border-bottom: none; }
            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 30px 0; }
            .info-item { padding: 16px; background: #f9fafb; border-radius: 8px; }
            .info-label { font-size: 12px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
            .info-value { font-size: 16px; color: #1f2937; font-weight: 600; }
            .footer { padding: 30px; text-align: center; background: #f9fafb; color: #6b7280; font-size: 14px; }
            .security-note { margin-top: 30px; padding: 16px; background: #eff6ff; border-left: 4px solid #3b82f6; border-radius: 4px; font-size: 14px; color: #1e40af; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🛡️ Certificate Verification</h1>
              <div class="status-badge">${statusText}</div>
            </div>
            
            <div class="content">
              <div class="status-box">
                <h2>Certificate Status</h2>
                <p class="reason">${reason}</p>
              </div>

              <div class="info-grid">
                <div class="info-item">
                  <div class="info-label">File Name</div>
                  <div class="info-value">${sanitizedFileName}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">Verified At</div>
                  <div class="info-value">${timestamp}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">Status</div>
                  <div class="info-value" style="color: ${statusColor};">${statusText}</div>
                </div>
              </div>

              ${detailsHtml ? `<div class="details-section">
                <h3>📋 Verification Details:</h3>
                ${detailsHtml}
              </div>` : ''}

              <div class="security-note">
                <strong>🔒 Security Notice:</strong> This certificate was verified using blockchain-powered technology with multiple authentication checks.
              </div>
            </div>

            <div class="footer">
              <p><strong>Certificate Verifier</strong></p>
              <p>Blockchain-powered authentication system</p>
              <p style="margin-top: 20px; font-size: 12px;">
                This is an automated verification email. Please do not reply.
              </p>
            </div>
          </div>
        </body>
        </html>
      `;

    const emailResponse = await resend.emails.send({
      from: "Certificate Verifier <onboarding@resend.dev>",
      to: [email],
      subject: `Certificate Verification Result: ${statusText}`,
      html: emailHtml,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ success: true, data: emailResponse }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error("Error in send-verification-email function:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
