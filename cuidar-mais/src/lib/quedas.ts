import * as Location from 'expo-location';

import { supabase } from './supabase';

/** Peça no momento do pareamento, não no meio de uma emergência. */
export async function pedirPermissaoLocalizacao() {
  try {
    await Location.requestForegroundPermissionsAsync();
  } catch {
    // localização é opcional
  }
}

async function obterPosicao(): Promise<{ lat: number; lng: number } | null> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') return null;

    const ultima = await Location.getLastKnownPositionAsync();
    if (ultima) return { lat: ultima.coords.latitude, lng: ultima.coords.longitude };

    const atual = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
    ]);
    return atual ? { lat: atual.coords.latitude, lng: atual.coords.longitude } : null;
  } catch {
    return null;
  }
}

/** Registra a queda no Supabase. O webhook cuida de avisar os responsáveis. */
export async function enviarAlertaQueda(token: string, simulada = false) {
  const posicao = await obterPosicao();

  const { error } = await supabase.rpc('registrar_queda', {
    p_token: token,
    p_lat: posicao?.lat ?? null,
    p_lng: posicao?.lng ?? null,
    p_simulada: simulada,
  });

  if (error) throw error;
}
