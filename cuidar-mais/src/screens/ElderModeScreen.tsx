import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ContagemQueda } from '../components/ContagemQueda';
import { useDetectorQueda } from '../lib/detectorQueda';
import { enviarAlertaQueda, pedirPermissaoLocalizacao } from '../lib/quedas';
import { supabase } from '../lib/supabase';

const CHAVE = 'cuidarmais:dispositivo_idoso';

type Pareamento = { token: string; idoso_id: string; idoso_nome: string };

export default function ElderModeScreen() {
  const navigation = useNavigation<any>();
  const [pareamento, setPareamento] = useState<Pareamento | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const [vinculando, setVinculando] = useState(false);
  const [monitorando, setMonitorando] = useState(true);
  const [contagem, setContagem] = useState(false);
  const [simulada, setSimulada] = useState(false);
  const [mensagem, setMensagem] = useState('');

  // Recupera o pareamento salvo no aparelho
  useEffect(() => {
    AsyncStorage.getItem(CHAVE)
      .then((v) => v && setPareamento(JSON.parse(v)))
      .finally(() => setCarregando(false));
  }, []);

  // Mantém a tela acesa enquanto monitora (o monitoramento só roda com o app aberto)
  useEffect(() => {
    if (pareamento && monitorando) {
      activateKeepAwakeAsync('queda');
      return () => {
        deactivateKeepAwake('queda');
      };
    }
  }, [pareamento, monitorando]);

  const aoDetectarQueda = useCallback(() => {
    setSimulada(false);
    setMensagem('');
    setContagem(true);
  }, []);

  useDetectorQueda({
    ativo: !!pareamento && monitorando && !contagem,
    onQueda: aoDetectarQueda,
  });

  async function vincular() {
    setErro('');
    if (!/^\d{6}$/.test(codigo.trim())) {
      setErro('Digite o código de 6 números.');
      return;
    }
    setVinculando(true);
    const { data, error } = await supabase.rpc('parear_dispositivo', { p_codigo: codigo.trim() });
    setVinculando(false);

    if (error || !data) {
      setErro('Código inválido ou expirado. Peça um novo ao responsável.');
      return;
    }

    await AsyncStorage.setItem(CHAVE, JSON.stringify(data));
    await pedirPermissaoLocalizacao();
    setPareamento(data as Pareamento);
    setCodigo('');
  }

  async function desvincular() {
    await AsyncStorage.removeItem(CHAVE);
    setPareamento(null);
    setMensagem('');
  }

  function simularQueda() {
    setSimulada(true);
    setMensagem('');
    setContagem(true);
  }

  async function confirmarEnvio() {
    if (!pareamento) return;
    setContagem(false);
    try {
      await enviarAlertaQueda(pareamento.token, simulada);
      setMensagem('Alerta enviado! Seus responsáveis foram avisados.');
    } catch {
      setMensagem('Não foi possível enviar o alerta. Verifique a internet e tente de novo.');
    }
  }

  function estouBem() {
    setContagem(false);
    setMensagem('Tudo bem! O alerta foi cancelado.');
  }

  if (carregando) {
    return (
      <SafeAreaView style={styles.centro}>
        <ActivityIndicator size="large" color="#1d6fd8" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {navigation.canGoBack() && (
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          style={styles.voltar}
        >
          <Text style={styles.voltarTexto}>‹ Voltar</Text>
        </Pressable>
      )}
      {!pareamento ? (
        <View style={styles.bloco}>
          <Text style={styles.titulo} accessibilityRole="header">
            Vincular este celular
          </Text>
          <Text style={styles.texto}>
            Peça a um responsável para abrir o idoso no app, tocar em “Vincular dispositivo” e
            informar o código de 6 números.
          </Text>

          <TextInput
            value={codigo}
            onChangeText={setCodigo}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="000000"
            accessibilityLabel="Código de 6 números"
            style={styles.input}
          />
          {!!erro && (
            <Text style={styles.erro} accessibilityLiveRegion="polite">
              {erro}
            </Text>
          )}

          <Pressable
            onPress={vincular}
            disabled={vinculando}
            accessibilityRole="button"
            style={[styles.botao, vinculando && { opacity: 0.6 }]}
          >
            <Text style={styles.botaoTexto}>{vinculando ? 'Vinculando...' : 'Vincular'}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.bloco}>
          <Text style={styles.titulo} accessibilityRole="header">
            Olá, {pareamento.idoso_nome.split(' ')[0]}
          </Text>
          <Text style={styles.texto}>
            {monitorando
              ? 'Estamos de olho. Se você cair, avisamos sua família.'
              : 'O monitoramento está pausado.'}
          </Text>

          <View style={styles.linha}>
            <Text style={styles.rotulo}>Monitorar quedas</Text>
            <Switch
              value={monitorando}
              onValueChange={setMonitorando}
              accessibilityLabel="Monitorar quedas"
            />
          </View>

          {!!mensagem && (
            <Text style={styles.mensagem} accessibilityLiveRegion="polite">
              {mensagem}
            </Text>
          )}

          <Pressable onPress={simularQueda} accessibilityRole="button" style={styles.botao}>
            <Text style={styles.botaoTexto}>Simular queda</Text>
          </Pressable>

          <Pressable onPress={desvincular} accessibilityRole="button" style={styles.botaoSec}>
            <Text style={styles.botaoSecTexto}>Desvincular este celular</Text>
          </Pressable>
        </View>
      )}

      <ContagemQueda visivel={contagem} onEstouBem={estouBem} onEnviar={confirmarEnvio} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#e6f0fb', padding: 20 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  voltar: { minHeight: 44, justifyContent: 'center' },
  voltarTexto: { color: '#0b4fa8', fontSize: 18, fontWeight: '800' },
  bloco: { gap: 16, flex: 1, justifyContent: 'center' },
  titulo: { fontSize: 30, fontWeight: '800', color: '#0b2f63' },
  texto: { fontSize: 18, color: '#0b4fa8' },
  input: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#1d6fd8',
    fontSize: 36,
    letterSpacing: 8,
    textAlign: 'center',
    paddingVertical: 12,
    color: '#0b2f63',
  },
  erro: { color: '#c62828', fontSize: 16, fontWeight: '700' },
  mensagem: { color: '#0b2f63', fontSize: 18, fontWeight: '700' },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#dbeafe',
    borderRadius: 14,
    padding: 16,
  },
  rotulo: { fontSize: 20, fontWeight: '700', color: '#0b2f63' },
  botao: {
    backgroundColor: '#1d6fd8',
    minHeight: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoTexto: { color: '#fff', fontSize: 22, fontWeight: '800' },
  botaoSec: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  botaoSecTexto: { color: '#0b4fa8', fontSize: 16, fontWeight: '700' },
});
