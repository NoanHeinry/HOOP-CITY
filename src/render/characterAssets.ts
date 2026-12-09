/*
 * Fichiers du personnage Kenney (CC0), intégrés au code JavaScript en base64.
 * L'hébergement des artefacts bloque le chargement de fichiers 3D à part (types non servis,
 * fetch d'URL data: refusé) : tout passe donc par ce module, chargé à la demande.
 */
import character from '../assets/characters/character-medium.glb?inline';
import idle from '../assets/characters/idle.glb?inline';
import shoot from '../assets/characters/shoot.glb?inline';
import jump from '../assets/characters/jump.glb?inline';
import skin from '../assets/characters/base-skin.png?inline';

/** Data URL base64 → ArrayBuffer, sans passer par fetch. */
function bytes(dataUrl: string): ArrayBuffer {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export const CHARACTER_FILES = {
  character: () => bytes(character),
  idle: () => bytes(idle),
  shoot: () => bytes(shoot),
  jump: () => bytes(jump),
  skin,
};
