export const NONCE_LENGTH = 12;

export function isValidNonce(nonce : Uint8Array): boolean {
    if (nonce.length == NONCE_LENGTH){
        return true;
    }
    return false;
}