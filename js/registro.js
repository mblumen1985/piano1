// Historial de práctica en la tablet (IndexedDB). Nada sale del dispositivo.
import { diaDe } from "./progreso.js";

const abrir = () => new Promise((bien, mal) => {
  const peticion = indexedDB.open("piano-suelto", 3);
  peticion.onupgradeneeded = () => {
    const bd = peticion.result;
    if (!bd.objectStoreNames.contains("chequeos")) bd.createObjectStore("chequeos", { keyPath: "id", autoIncrement: true });
    if (!bd.objectStoreNames.contains("dias")) bd.createObjectStore("dias", { keyPath: "dia" }); // { dia, segundos }
    if (!bd.objectStoreNames.contains("obras")) bd.createObjectStore("obras", { keyPath: "id" }); // partituras propias
  };
  peticion.onsuccess = () => {
    peticion.result.onversionchange = () => peticion.result.close(); // otra pestaña trae una versión nueva
    bien(peticion.result);
  };
  peticion.onerror = () => mal(peticion.error);
});

let base = null;

async function operar(almacen, modo, accion) {
  base ??= abrir().catch((e) => { base = null; throw e; });
  const bd = await base;
  return new Promise((bien, mal) => {
    const transaccion = bd.transaction(almacen, modo);
    const peticion = accion(transaccion.objectStore(almacen));
    transaccion.oncomplete = () => bien(peticion?.result);
    transaccion.onerror = transaccion.onabort = () => mal(transaccion.error);
  });
}

/** datos: { actividad, sensacion, ... }. Un fallo al guardar no interrumpe la práctica. */
export async function guardarChequeo(datos) {
  try {
    await operar("chequeos", "readwrite", (a) => a.add({ fecha: new Date().toISOString(), ...datos }));
    navigator.storage?.persist?.();
  } catch (e) {
    console.warn("No se pudo guardar el chequeo", e);
  }
}

export const leerChequeos = () => operar("chequeos", "readonly", (a) => a.getAll());
export const leerObras = () => operar("obras", "readonly", (a) => a.getAll());
export const leerObra = (id) => operar("obras", "readonly", (a) => a.get(id));
export const guardarObra = (obra) => operar("obras", "readwrite", (a) => a.put(obra));
export const borrarObra = (id) => operar("obras", "readwrite", (a) => a.delete(id));
export const leerDias = () => operar("dias", "readonly", (a) => a.getAll());

export async function importar({ chequeos, dias }) {
  await operar("chequeos", "readwrite", (a) => { for (const c of chequeos) a.add(c); });
  await operar("dias", "readwrite", (a) => { for (const d of dias) a.put(d); });
}

/** Suma segundos de práctica al día de hoy. */
export async function sumarTiempo(segundos) {
  const dia = diaDe(Date.now());
  try {
    await operar("dias", "readwrite", (a) => {
      const lectura = a.get(dia);
      lectura.onsuccess = () => a.put({ dia, segundos: (lectura.result?.segundos ?? 0) + segundos });
    });
  } catch (e) {
    console.warn("No se pudo guardar el tiempo", e);
  }
}
