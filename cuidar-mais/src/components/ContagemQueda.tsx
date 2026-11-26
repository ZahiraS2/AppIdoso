import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';

type Props = {
  visivel: boolean;
  segundos?: number;
  /** O idoso tocou em "Estou bem": cancela o alerta. */
  onEstouBem: () => void;
  /** Tocou em "Preciso de ajuda" ou a contagem acabou: envia o alerta. */
  onEnviar: () => void;
};

export function ContagemQueda({ visivel, segundos = 30, onEstouBem, onEnviar }: Props) {
  const [restante, setRestante] = useState(segundos);
  const enviarRef = useRef(onEnviar);
  enviarRef.current = onEnviar;

  useEffect(() => {
    if (!visivel) return;

    setRestante(segundos);
    Vibration.vibrate([0, 600, 400], true);

    const fim = Date.now() + segundos * 1000;
    const timer = setInterval(() => {
      const r = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
      setRestante(r);
      if (r === 0) {
        clearInterval(timer);
        Vibration.cancel();
        enviarRef.current();
      }
    }, 250);

    return () => {
      clearInterval(timer);
      Vibration.cancel();
    };
  }, [visivel, segundos]);

  return (
    <Modal visible={visivel} animationType="fade" transparent={false} onRequestClose={onEstouBem}>
      <View style={styles.container} accessibilityViewIsModal>
        <Text style={styles.titulo} accessibilityRole="header">
          Detectamos uma possível queda
        </Text>
        <Text style={styles.contador} accessibilityLiveRegion="polite">
          {restante}
        </Text>
        <Text style={styles.texto}>
          Se você está bem, toque no botão verde. Sem resposta, vamos avisar seus responsáveis.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Estou bem, cancelar alerta"
          onPress={onEstouBem}
          style={[styles.botao, styles.botaoBem]}
        >
          <Text style={styles.botaoTexto}>Estou bem</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preciso de ajuda, avisar agora"
          onPress={onEnviar}
          style={[styles.botao, styles.botaoAjuda]}
        >
          <Text style={styles.botaoTexto}>Preciso de ajuda</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b2f63',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  titulo: { color: '#fff', fontSize: 26, fontWeight: '800', textAlign: 'center' },
  contador: { color: '#dbeafe', fontSize: 96, fontWeight: '800' },
  texto: { color: '#e6f0fb', fontSize: 18, textAlign: 'center', marginBottom: 12 },
  botao: {
    width: '100%',
    minHeight: 72,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoBem: { backgroundColor: '#2e9e5b' },
  botaoAjuda: { backgroundColor: '#c62828' },
  botaoTexto: { color: '#fff', fontSize: 24, fontWeight: '800' },
});
