// Лазерні рулетки з Bluetooth (Web Bluetooth: Chrome/Edge на Android і Windows; на iPhone його немає).
// Протокол Bosch і Leica — за відкритими описами, список у README.
const BOSCH = [
  ['02a6c0d0-0451-4000-b000-fb3210111989', '02a6c0d1-0451-4000-b000-fb3210111989'],
  ['00005301-0000-0041-5253-534f46540000', '00004301-0000-0041-5253-534f46540000'],
  ['0000fde8-0000-1000-8000-00805f9b34fb', '02a6c0d2-0451-4000-b000-fb3210111989'],
];
const LEICA = '3ab10100-f831-4395-b29d-570977d5bf94';
const LEICA_DIST = ['3ab10101-f831-4395-b29d-570977d5bf94', '3ab1010d-f831-4395-b29d-570977d5bf94'];
const AUTOSYNC = new Uint8Array([0xc0, 0x55, 0x02, 0x01, 0x00, 0x1a]); // «шли кожен замір сам»

export const supported = () => !!navigator.bluetooth;
export function parseBosch(v) {
  if (v.byteLength < 11 || v.getUint8(0) !== 0xc0 || v.getUint8(1) !== 0x55 || v.getUint8(2) !== 0x10) return null;
  const mode = v.getUint8(3) >> 2;
  if (mode !== 1 && mode !== 2) return null; // площа, об'єм, помилка
  return meters(v.getFloat32(7, true));
}
export const parseLeica = v => v.byteLength >= 4 ? meters(v.getFloat32(0, true)) : null;
const meters = m => Number.isFinite(m) && m > 0.02 && m < 300 ? Math.round(m * 10000) / 10 : null;

export async function connect(onMm, onOff) {
  const dev = await navigator.bluetooth.requestDevice({
    filters: [{ namePrefix: 'Bosch' }, { namePrefix: 'GLM' }, { namePrefix: 'PLR' }, { namePrefix: 'UD' }, { namePrefix: 'DISTO' }, { services: [LEICA] }],
    optionalServices: [LEICA, ...BOSCH.map(b => b[0])],
  });
  dev.addEventListener('gattserverdisconnected', onOff);
  try {
    const gatt = await dev.gatt.connect();
    const listen = async (ch, parse) => {
      ch.addEventListener('characteristicvaluechanged', e => { const mm = parse(e.target.value); if (mm) onMm(mm); });
      await ch.startNotifications();
    };
    for (const [svc, chr] of BOSCH) {
      let ch;
      try { ch = await (await gatt.getPrimaryService(svc)).getCharacteristic(chr); } catch { continue; }
      await listen(ch, parseBosch);
      await (ch.properties.write ? ch.writeValueWithResponse(AUTOSYNC) : ch.writeValueWithoutResponse(AUTOSYNC));
      return dev;
    }
    const svc = await gatt.getPrimaryService(LEICA);
    let ok = false;
    for (const id of LEICA_DIST) { try { await listen(await svc.getCharacteristic(id), parseLeica); ok = true; break; } catch { /* інша модель */ } }
    if (!ok) throw new Error('Рулетка підключилась, але не віддає відстань');
    return dev;
  } catch (e) { dev.gatt.disconnect(); throw e; }
}
