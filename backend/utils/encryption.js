const crypto = require('crypto');

class EncryptionService {
    constructor(secret = process.env.ENCRYPTION_KEY || 'default_secret_key_32_bytes_long!') {
        // Ensure secret is 32 bytes
        this.secret = crypto
            .createHash('sha256')
            .update(secret)
            .digest();
    }

    // Encrypt data using AES-256-GCM
    encrypt(data) {
        try {
            const iv = crypto.randomBytes(16);
            const cipher = crypto.createCipheriv('aes-256-gcm', this.secret, iv);

            let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
            encrypted += cipher.final('hex');

            const authTag = cipher.getAuthTag();

            return {
                iv: iv.toString('hex'),
                data: encrypted,
                authTag: authTag.toString('hex')
            };
        } catch (error) {
            console.error('Encryption error:', error);
            throw error;
        }
    }

    // Decrypt data
    decrypt(encryptedData) {
        try {
            const decipher = crypto.createDecipheriv(
                'aes-256-gcm',
                this.secret,
                Buffer.from(encryptedData.iv, 'hex')
            );

            decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));

            let decrypted = decipher.update(encryptedData.data, 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            return JSON.parse(decrypted);
        } catch (error) {
            console.error('Decryption error:', error);
            throw error;
        }
    }

    // Hash for file integrity
    hashFile(fileBuffer) {
        return crypto
            .createHash('sha256')
            .update(fileBuffer)
            .digest('hex');
    }

    // Generate public/private key pair for end-to-end encryption
    generateKeyPair() {
        return crypto.generateKeyPairSync('rsa', {
            modulusLength: 4096,
            publicKeyEncoding: {
                type: 'spki',
                format: 'pem'
            },
            privateKeyEncoding: {
                type: 'pkcs8',
                format: 'pem'
            }
        });
    }
}

module.exports = new EncryptionService();
