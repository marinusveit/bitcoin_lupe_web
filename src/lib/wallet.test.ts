import { describe, expect, it } from 'vitest';
import { bytesToHex } from './hash';
import { addressP2PKH, publicKey } from './keys';
import {
  DEMO_ACCOUNT_PATH,
  deriveKey,
  isValidMnemonic,
  miscopyWord,
  mnemonicFromEntropy,
  receivingAddresses,
  seedFromMnemonic,
} from './wallet';

const MAINNET = { private: 0x0488ade4, public: 0x0488b21e };
const ABANDON = [...Array<string>(11).fill('abandon'), 'about'];
/** Beispiel aus Mastering Bitcoin, Kap. 5; die Arbeit nutzt den Anfang (0c1e24 ergibt army). */
const ARMY = 'army van defense carry jealous true garbage claim echo media make crunch'.split(' ');

describe('wallet: Merksatz nach BIP 39', () => {
  it('Testvektor: Zufallszahl 00…00 mit Passphrase TREZOR', () => {
    expect(mnemonicFromEntropy('00'.repeat(16))).toEqual(ABANDON);
    expect(seedFromMnemonic(ABANDON, 'TREZOR')).toBe(
      'c55257c360c07c72029aebc1b53c05ed0362ada38ead3e3e9efa3708e53495531f09a6987599d18264c1e1c92f2cf141630c7a3c4ab7c81b2f001698e7463b04',
    );
  });

  it('Beispiel aus Mastering Bitcoin, ohne und mit Passphrase', () => {
    expect(mnemonicFromEntropy('0c1e24e5917779d297e14d45f14e1a1a')).toEqual(ARMY);
    expect(seedFromMnemonic(ARMY)).toBe(
      '5b56c417303faa3fcba7e57400e120a0ca83ec5a4fc9ffba757fbe63fbd77a89a1a3be4c67196f57c39a88b76373733891bfaba16ed27a813ceed498804c0570',
    );
    expect(seedFromMnemonic(ARMY, 'SuperDuperSecret')).toBe(
      '3b5df16df2157104cfdd22830162a5e170c0161653e3afe6c88defeefb0818c793dbb28ab3ab091897d0715861dc8a18358f80b79d49acf64142ae57037d1d54',
    );
  });

  it('falsche Prüfsumme wird erkannt und ergibt keinen Seed', () => {
    const wrong = Array<string>(12).fill('abandon');
    expect(isValidMnemonic(wrong)).toBe(false);
    expect(() => seedFromMnemonic(wrong)).toThrow();
  });

  it('miscopyWord tauscht genau ein Wort, auch an den Rändern der Zufallszahl', () => {
    for (const [r, index] of [[0, 0], [0.5, 6], [0.999999, 11]] as const) {
      const words = miscopyWord(ARMY, () => r);
      expect(words.flatMap((w, i) => (w === ARMY[i] ? [] : [i]))).toEqual([index]);
    }
  });
});

describe('wallet: Schlüsselbaum nach BIP 32 und BIP 44', () => {
  it("BIP 32, Testvektor 1: m und m/0'/1", () => {
    const seed = '000102030405060708090a0b0c0d0e0f';
    expect(deriveKey(seed, 'm', MAINNET).privateExtendedKey).toBe(
      'xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi',
    );
    expect(deriveKey(seed, "m/0'/1", MAINNET).publicExtendedKey).toBe(
      'xpub6ASuArnXKPbfEwhqN6e3mwBcDTgzisQN1wXN9BJcM47sSikHjJf3UFHKkNAWbWMiGj7Wf5uMash7SyYq527Hqck2AxYysAA7xmALppuCkwQ',
    );
  });

  it('erste Testnetz-Adresse zum Merksatz „abandon … about“', () => {
    const account = deriveKey(seedFromMnemonic(ABANDON), DEMO_ACCOUNT_PATH);
    expect(receivingAddresses(account.publicExtendedKey, 1)).toEqual([
      { path: "m/44'/1'/0'/0/0", address: 'mkpZhYtJu2r87Js3pDiWJDmPte2NRZ8bJV' },
    ]);
  });

  it('öffentlicher Weg (nur tpub) und privater Weg ergeben dieselbe Adresse', () => {
    const account = deriveKey(seedFromMnemonic(ARMY), DEMO_ACCOUNT_PATH);
    const priv = bytesToHex(account.derive('m/0/3').privateKey!);
    const [, , , fourth] = receivingAddresses(account.publicExtendedKey, 4);
    expect(fourth).toEqual({ path: "m/44'/1'/0'/0/3", address: addressP2PKH(publicKey(priv), 0x6f) });
  });
});
