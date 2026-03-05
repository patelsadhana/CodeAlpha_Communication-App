// Client-side encryption utility
class EncryptionService {
    constructor() {
        this.algorithm = 'AES-GCM';
        this.keyLength = 256;
    }

    // Generate encryption key from password
    async generateKey(password) {
        const encoder = new TextEncoder();
        const data = encoder.encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);

        return await crypto.subtle.importKey(
            'raw',
            hashBuffer,
            { name: this.algorithm },
            false,
            ['encrypt', 'decrypt']
        );
    }

    // Encrypt message
    async encrypt(message, password) {
        try {
            const key = await this.generateKey(password);
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const encoder = new TextEncoder();
            const data = encoder.encode(message);

            const encryptedData = await crypto.subtle.encrypt(
                { name: this.algorithm, iv },
                key,
                data
            );

            return {
                iv: Array.from(iv),
                data: Array.from(new Uint8Array(encryptedData)),
                algorithm: this.algorithm
            };
        } catch (error) {
            console.error('Encryption error:', error);
            throw error;
        }
    }

    // Decrypt message
    async decrypt(encryptedMessage, password) {
        try {
            const key = await this.generateKey(password);
            const iv = new Uint8Array(encryptedMessage.iv);
            const data = new Uint8Array(encryptedMessage.data);

            const decryptedData = await crypto.subtle.decrypt(
                { name: this.algorithm, iv },
                key,
                data
            );

            const decoder = new TextDecoder();
            return decoder.decode(decryptedData);
        } catch (error) {
            console.error('Decryption error:', error);
            throw error;
        }
    }

    // Generate random key
    generateRandomKey() {
        return crypto.getRandomValues(new Uint8Array(32));
    }
}

export default new EncryptionService();
