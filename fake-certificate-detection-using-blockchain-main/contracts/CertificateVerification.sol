// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title CertificateVerification
 * @dev Smart contract for storing and verifying certificate hashes on blockchain
 */
contract CertificateVerification {
    struct Certificate {
        string certificateHash;
        string fileName;
        uint256 timestamp;
        address issuer;
    }

    mapping(uint256 => Certificate) public certificates;
    uint256 public certificateCount;

    event CertificateStored(
        uint256 indexed certificateId,
        string certificateHash,
        string fileName,
        address indexed issuer,
        uint256 timestamp
    );

    /**
     * @dev Store a new certificate hash on blockchain
     * @param certificateHash The SHA-256 hash of the certificate
     * @param fileName The original file name
     * @return The certificate ID
     */
    function storeCertificate(
        string memory certificateHash,
        string memory fileName
    ) public returns (uint256) {
        certificateCount++;
        uint256 certificateId = certificateCount;

        certificates[certificateId] = Certificate({
            certificateHash: certificateHash,
            fileName: fileName,
            timestamp: block.timestamp,
            issuer: msg.sender
        });

        emit CertificateStored(
            certificateId,
            certificateHash,
            fileName,
            msg.sender,
            block.timestamp
        );

        return certificateId;
    }

    /**
     * @dev Retrieve certificate details by ID
     * @param certificateId The certificate ID to retrieve
     * @return certificateHash The certificate hash
     * @return fileName The file name
     * @return timestamp The timestamp when stored
     * @return issuer The address that stored the certificate
     */
    function getCertificate(uint256 certificateId)
        public
        view
        returns (
            string memory certificateHash,
            string memory fileName,
            uint256 timestamp,
            address issuer
        )
    {
        require(certificateId > 0 && certificateId <= certificateCount, "Invalid certificate ID");
        Certificate memory cert = certificates[certificateId];
        return (cert.certificateHash, cert.fileName, cert.timestamp, cert.issuer);
    }

    /**
     * @dev Verify if a certificate hash exists on blockchain
     * @param certificateHash The hash to verify
     * @return exists Whether the certificate exists
     * @return certificateId The ID if found
     */
    function verifyCertificateHash(string memory certificateHash)
        public
        view
        returns (bool exists, uint256 certificateId)
    {
        for (uint256 i = 1; i <= certificateCount; i++) {
            if (
                keccak256(abi.encodePacked(certificates[i].certificateHash)) ==
                keccak256(abi.encodePacked(certificateHash))
            ) {
                return (true, i);
            }
        }
        return (false, 0);
    }
}
