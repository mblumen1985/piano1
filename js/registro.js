// Historial de práctica en la tablet (IndexedDB). Nada sale del dispositivo.

const abrir = () => new Promise((bien, mal) => {
  const peticion = indexedDB.open("piano-suelto", 1);
  peticion.onupgradeneeded = () =>
    peticion.result.createObjectStore("chequeos", { keyPath: "id", autoIncrement: true });
  peticion.onsuccess = () => bien(peticion.result);
  peticion.onerror = () => mal(peticion.error);
});

let base = null;

async function operar(modo, accion) {
  base ??= abrir();
  const bd = await base;
  return new Promise((bien, mal) => {
    const transaccion = bd.transaction("chequeos", modo);
    const peticion = accion(transaccion.objectStore("chequeos"));
    transaccion.oncomplete = () => bien(peticion.result);
    transaccion.onerror = transaccion.onabort = () => mal(transaccion.error);
  });
}

/** datos: { actividad, sensacion, ... }. Un fallo al guardar no interrumpe la práctica. */
export async function guardarChequeo(datos) {
  try {
    await operar("readwrite", (almacen) => almacen.add({ fecha: new Date().toISOString(), ...datos }));
    navigator.storage?.persist?.();
  } catch (e) {
    console.warn("No se pudo guardar el chequeo", e);
  }
}

export const leerChequeos = () => operar("readonly", (almacen) => almacen.getAll());
