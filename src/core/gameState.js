export const saveSlots = [0, 1, 2];

export function createDefaultState() {
  return {
    profile: { prenom: 'Alex', nom: 'Martin', sexe: 'Masculin' },
    needs: { faim: 82, soif: 76, fatigue: 90, sommeil: 88, hygiene: 95, sante: 100, stress: 12 },
    money: 2450,
    bank: 18500,
    position: { x: 0, y: 0, z: 0 },
    hour: 8.4,
    selectedSlot: 0,
  };
}

export function saveGame(slot, state) {
  localStorage.setItem(`life-rp-slot-${slot}`, JSON.stringify({ ...state, savedAt: Date.now() }));
}

export function loadGame(slot) {
  const raw = localStorage.getItem(`life-rp-slot-${slot}`);
  return raw ? JSON.parse(raw) : null;
}
