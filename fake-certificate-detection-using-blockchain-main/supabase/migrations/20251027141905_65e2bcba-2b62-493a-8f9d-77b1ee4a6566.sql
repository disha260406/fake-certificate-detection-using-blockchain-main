-- Create verification_records table
CREATE TABLE public.verification_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  file_name TEXT NOT NULL,
  status TEXT NOT NULL,
  hash TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.verification_records ENABLE ROW LEVEL SECURITY;

-- Create policy to allow anyone to read records
CREATE POLICY "Anyone can view verification records"
ON public.verification_records
FOR SELECT
USING (true);

-- Create policy to allow anyone to insert records
CREATE POLICY "Anyone can insert verification records"
ON public.verification_records
FOR INSERT
WITH CHECK (true);

-- Create index for faster queries
CREATE INDEX idx_verification_records_created_at ON public.verification_records(created_at DESC);