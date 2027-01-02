import { HDKey, type Versions } from '@scure/bip32';
import { entropyToMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { bytesToHex, hexToBytes } from './hash';
import { addressP2PKH } from './keys';

/**
 * Merksatz (BIP 39) und Schlüsselbaum (BIP 32, BIP 44) für die Wallet-Demo. Die Demo rechnet
 * ausschließlich im Testnetz, dort haben Bitcoin keinen Wert: Währungsnummer 1' statt 0',
 * Adressen beginnen mit m oder n, erweiterte Schlüssel mit tprv und tpub statt xprv und xpub.
 */

const TESTNET: Versions = { private: 0x04358394, public: 0x043587cf };
const TESTNET_P2PKH = 0x6f;

/** Pfad des ersten Kontos nach BIP 44 im Testnetz. */
export const DEMO_ACCOUNT_PATH = "m/44'/1'/0'";

export interface ReceivingAddress {
  path: string;
  address: string;
}

/** Merksatz zu einer Zufallszahl von 128 bis 256 Bit in Hex. */
export function mnemonicFromEntropy(entropyHex: string): string[] {
  return entropyToMnemonic(hexToBytes(entropyHex), wordlist).split(' ');
}

/** Stehen alle Wörter in der Liste und passt die Prüfsumme? */
export function isValidMnemonic(words: string[]): boolean {
  return validateMnemonic(words.join(' '), wordlist);
}

/** Ersetzt ein zufälliges Wort durch ein anderes aus der Liste. */
export function miscopyWord(words: string[], random: () => number = Math.random): { words: string[]; index: number } {
  const index = Math.floor(random() * words.length);
  // Versatz 1 bis 2047, damit nie dasselbe Wort herauskommt.
  const offset = 1 + Math.floor(random() * (wordlist.length - 1));
  const replacement = wordlist[(wordlist.indexOf(words[index]!) + offset) % wordlist.length]!;
  return { words: words.map((w, i) => (i === index ? replacement : w)), index };
}

/** 512 Bit langer Seed (Hex) aus Merksatz und optionaler Passphrase; wirft bei falscher Prüfsumme. */
export function seedFromMnemonic(words: string[], passphrase = ''): string {
  if (!isValidMnemonic(words)) throw new Error('Ungültiger Merksatz: Wort unbekannt oder Prüfsumme falsch.');
  return bytesToHex(mnemonicToSeedSync(words.join(' '), passphrase));
}

/** Schlüssel an einer Stelle des Baums, ausgehend vom Seed. */
export function deriveKey(seedHex: string, path: string, versions: Versions = TESTNET): HDKey {
  return HDKey.fromMasterSeed(hexToBytes(seedHex), versions).derive(path);
}

/** Die ersten Empfangsadressen eines Kontos. Dafür genügt dessen erweiterter öffentlicher Schlüssel. */
export function receivingAddresses(accountPublicKey: string, count: number): ReceivingAddress[] {
  const receive = HDKey.fromExtendedKey(accountPublicKey, TESTNET).deriveChild(0);
  return Array.from({ length: count }, (_, i) => ({
    path: `${DEMO_ACCOUNT_PATH}/0/${i}`,
    address: addressP2PKH(bytesToHex(receive.deriveChild(i).publicKey!), TESTNET_P2PKH),
  }));
}
