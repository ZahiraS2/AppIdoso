import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from './supabase';

// Como a notificação aparece com o app aberto
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let tokenAtual: string | null = null;

/** Chame depois do login. Salva o token de push do aparelho para o usuário logado. */
export async function registrarPushToken(): Promise<string | null> {
  try {
    if (!Device.isDevice) return null; // emulador não recebe push

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('quedas', {
        name: 'Alertas de queda',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 250, 500],
        sound: 'default',
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

    const { data: token } = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) return null;

    const { error } = await supabase.from('push_tokens').upsert({
      token,
      user_id: user.id,
      email: user.email.toLowerCase(),
      atualizado_em: new Date().toISOString(),
    });
    if (error) throw error;

    tokenAtual = token;
    return token;
  } catch (e) {
    // No Android, o Expo Go não suporta push remoto: use uma development build.
    console.warn('Não foi possível registrar o push token:', e);
    return null;
  }
}

/** Chame ANTES de fazer logout, para o aparelho não receber alertas da conta antiga. */
export async function removerPushToken() {
  if (!tokenAtual) return;
  await supabase.from('push_tokens').delete().eq('token', tokenAtual);
  tokenAtual = null;
}
