-- Add blockchain-specific columns to verification_records table
ALTER TABLE verification_records 
ADD COLUMN IF NOT EXISTS blockchain_tx_hash TEXT,
ADD COLUMN IF NOT EXISTS blockchain_block_number BIGINT,
ADD COLUMN IF NOT EXISTS blockchain_network TEXT DEFAULT 'polygon',
ADD COLUMN IF NOT EXISTS blockchain_timestamp TIMESTAMP WITH TIME ZONE;