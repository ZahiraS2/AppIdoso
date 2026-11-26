import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef } from 'react';

// ---- Parâmetros (ajuste testando com o seu aparelho) ----
const INTERVALO_MS = 50; // 20 leituras por segundo
const LIMITE_IMPACTO_G = 2.8; // pico de aceleração que indica um impacto forte
const IGNORAR_APOS_IMPACTO_MS = 500; // ignora o quicar logo após o impacto
const JANELA_IMOBILIDADE_MS = 3000; // tempo parado depois do impacto
const LIMITE_MOVIMENTO_G = 0.25; // variação acima disso = o aparelho se mexeu
const PAUSA_APOS_ALERTA_MS = 60_000; // evita alertas repetidos

type Opcoes = {
  ativo: boolean;
  onQueda: () => void;
};

/**
 * Detecta uma possível queda: impacto forte seguido de imobilidade.
 * O acelerômetro do expo-sensors devolve valores em "g" (1 g ≈ aparelho parado).
 */
export function useDetectorQueda({ ativo, onQueda }: Opcoes) {
  const onQuedaRef = useRef(onQueda);
  onQuedaRef.current = onQueda;

  useEffect(() => {
    if (!ativo) return;

    let fase: 'normal' | 'imobilidade' = 'normal';
    let inicioJanela = 0;
    let moveu = false;
    let pausaAte = 0;

    Accelerometer.setUpdateInterval(INTERVALO_MS);

    const assinatura = Accelerometer.addListener(({ x, y, z }) => {
      const agora = Date.now();
      if (agora < pausaAte) return;

      const g = Math.sqrt(x * x + y * y + z * z);

      if (fase === 'normal') {
        if (g > LIMITE_IMPACTO_G) {
          fase = 'imobilidade';
          inicioJanela = agora;
          moveu = false;
        }
        return;
      }

      const decorrido = agora - inicioJanela;
      if (decorrido < IGNORAR_APOS_IMPACTO_MS) return;

      if (Math.abs(g - 1) > LIMITE_MOVIMENTO_G) moveu = true;

      if (moveu) {
        // mexeu depois do impacto: provavelmente não foi queda
        fase = 'normal';
        return;
      }

      if (decorrido >= JANELA_IMOBILIDADE_MS) {
        fase = 'normal';
        pausaAte = agora + PAUSA_APOS_ALERTA_MS;
        onQuedaRef.current();
      }
    });

    return () => assinatura.remove();
  }, [ativo]);
}
