-- Add file_url column to verification_records table
ALTER TABLE verification_records ADD COLUMN file_url text;

-- Create storage bucket for certificates
INSERT INTO storage.buckets (id, name, public) 
VALUES ('certificates', 'certificates', true);

-- Allow anyone to upload certificates
CREATE POLICY "Anyone can upload certificates"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'certificates');

-- Allow anyone to view certificates
CREATE POLICY "Anyone can view certificates"
ON storage.objects
FOR SELECT
USING (bucket_id = 'certificates');