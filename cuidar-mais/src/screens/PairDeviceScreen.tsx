import { useNavigation, useRoute } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '../lib/supabase';

/** Recebe route.params.idosoId (uuid do idoso na tabela elders). */
export default function PairDeviceScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { idosoId } = route.params as { idosoId: string };

  const [codigo, setCodigo] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');

  async function gerar() {
    setErro('');
    setGerando(true);
    const { data, error } = await supabase.rpc('gerar_codigo_pareamento', { p_idoso: idosoId });
    setGerando(false);

    if (error || !data) {
      setErro('Não foi possível gerar o código. Tente novamente.');
      return;
    }
    setCodigo(data as string);
  }

  return (
    <SafeAreaView style={styles.container}>
      <Pressable
        onPress={() => navigation.goBack()}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        style={styles.voltar}
      >
        <Text style={styles.voltarTexto}>‹ Voltar</Text>
      </Pressable>

      <Text style={styles.titulo} accessibilityRole="header">
        Vincular o celular do idoso
      </Text>

      <View style={styles.passos}>
        <Text style={styles.passo}>1. Toque em “Gerar código” abaixo.</Text>
        <Text style={styles.passo}>
          2. No celular do idoso, abra o Cuidar+ e escolha “Sou o idoso”.
        </Text>
        <Text style={styles.passo}>3. Digite o código de 6 números. Ele vale por 10 minutos.</Text>
      </View>

      {codigo && (
        <View style={styles.caixaCodigo}>
          <Text style={styles.codigo} accessibilityLabel={`Código ${codigo.split('').join(' ')}`}>
            {codigo}
          </Text>
        </View>
      )}

      {!!erro && (
        <Text style={styles.erro} accessibilityLiveRegion="polite">
          {erro}
        </Text>
      )}

      <Pressable
        onPress={gerar}
        disabled={gerando}
        accessibilityRole="button"
        style={[styles.botao, gerando && { opacity: 0.6 }]}
      >
        <Text style={styles.botaoTexto}>
          {gerando ? 'Gerando...' : codigo ? 'Gerar novo código' : 'Gerar código'}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e6f0fb', padding: 20, gap: 16 },
  voltar: { minHeight: 44, justifyContent: 'center' },
  voltarTexto: { color: '#0b4fa8', fontSize: 18, fontWeight: '800' },
  titulo: { fontSize: 26, fontWeight: '800', color: '#0b2f63' },
  passos: { gap: 8 },
  passo: { fontSize: 17, color: '#0b4fa8' },
  caixaCodigo: {
    backgroundColor: '#fff',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#1d6fd8',
    alignItems: 'center',
    paddingVertical: 24,
  },
  codigo: { fontSize: 56, fontWeight: '800', letterSpacing: 10, color: '#0b2f63' },
  erro: { color: '#c62828', fontSize: 16, fontWeight: '700' },
  botao: {
    backgroundColor: '#1d6fd8',
    minHeight: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoTexto: { color: '#fff', fontSize: 20, fontWeight: '800' },
});
