import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { supabase } from '../lib/supabase';

type Status = 'alerta_enviado' | 'confirmado' | 'falso_alarme';

type Queda = {
  id: string;
  ocorrida_em: string;
  status: Status;
  simulada: boolean;
  latitude: number | null;
  longitude: number | null;
};

const ROTULO: Record<Status, string> = {
  alerta_enviado: 'Aguardando atendimento',
  confirmado: 'Queda confirmada',
  falso_alarme: 'Falso alarme',
};

/** Use dentro da aba "Resumo" da tela do idoso: <HistoricoQuedas idosoId={id} /> */
export function HistoricoQuedas({ idosoId }: { idosoId: string }) {
  const navigation = useNavigation<any>();
  const [quedas, setQuedas] = useState<Queda[]>([]);

  const carregar = useCallback(async () => {
    const { data } = await supabase
      .from('quedas')
      .select('id, ocorrida_em, status, simulada, latitude, longitude')
      .eq('idoso_id', idosoId)
      .order('ocorrida_em', { ascending: false })
      .limit(20);
    setQuedas((data as Queda[]) ?? []);
  }, [idosoId]);

  useEffect(() => {
    carregar();

    const canal = supabase
      .channel(`quedas-${idosoId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quedas', filter: `idoso_id=eq.${idosoId}` },
        carregar,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [idosoId, carregar]);

  async function atualizarStatus(id: string, status: Status) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    await supabase.from('quedas').update({ status, resolvido_por: user?.id }).eq('id', id);
    carregar();
  }

  return (
    <View style={styles.secao}>
      <Text style={styles.titulo} accessibilityRole="header">
        Quedas
      </Text>

      <Pressable
        onPress={() => navigation.navigate('PairDevice', { idosoId })}
        accessibilityRole="button"
        style={styles.botaoVincular}
      >
        <Text style={styles.botaoVincularTexto}>Vincular dispositivo</Text>
      </Pressable>

      {quedas.length === 0 && <Text style={styles.vazio}>Nenhuma queda registrada.</Text>}

      {quedas.map((q) => (
        <View key={q.id} style={[styles.cartao, q.status === 'alerta_enviado' && styles.cartaoAlerta]}>
          <Text style={styles.data}>
            {new Date(q.ocorrida_em).toLocaleString('pt-BR')}
            {q.simulada ? '  (simulada)' : ''}
          </Text>
          <Text style={styles.status}>{ROTULO[q.status]}</Text>

          {q.latitude != null && q.longitude != null && (
            <Pressable
              onPress={() =>
                Linking.openURL(`https://www.google.com/maps?q=${q.latitude},${q.longitude}`)
              }
              accessibilityRole="link"
            >
              <Text style={styles.link}>Ver local no mapa</Text>
            </Pressable>
          )}

          {q.status === 'alerta_enviado' && (
            <View style={styles.acoes}>
              <Pressable
                onPress={() => atualizarStatus(q.id, 'confirmado')}
                accessibilityRole="button"
                style={[styles.acao, { backgroundColor: '#1d6fd8' }]}
              >
                <Text style={styles.acaoTexto}>Estou atendendo</Text>
              </Pressable>
              <Pressable
                onPress={() => atualizarStatus(q.id, 'falso_alarme')}
                accessibilityRole="button"
                style={[styles.acao, { backgroundColor: '#5b6b82' }]}
              >
                <Text style={styles.acaoTexto}>Falso alarme</Text>
              </Pressable>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  secao: { gap: 10 },
  titulo: { fontSize: 20, fontWeight: '800', color: '#0b2f63' },
  vazio: { color: '#0b4fa8', fontSize: 16 },
  botaoVincular: {
    backgroundColor: '#dbeafe',
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoVincularTexto: { color: '#0b4fa8', fontWeight: '800', fontSize: 16 },
  cartao: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 6 },
  cartaoAlerta: { borderWidth: 2, borderColor: '#c62828' },
  data: { fontSize: 16, fontWeight: '700', color: '#0b2f63' },
  status: { fontSize: 15, color: '#0b4fa8' },
  link: { color: '#1d6fd8', fontWeight: '700', textDecorationLine: 'underline' },
  acoes: { flexDirection: 'row', gap: 8, marginTop: 6 },
  acao: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  acaoTexto: { color: '#fff', fontWeight: '800' },
});
