import { Linking, Platform } from 'react-native';
import { whatsappNumber } from './domain';

export async function openWhatsApp(message: string, number?: string) {
  const phone = whatsappNumber(number);
  const params = new URLSearchParams({ text: message });
  if (phone) params.set('phone', phone);
  if (Platform.OS !== 'web') {
    try {
      await Linking.openURL('whatsapp://send?' + params.toString());
      return;
    } catch {
      // A browser can open the same draft when the native URL handler is unavailable.
    }
  }
  await Linking.openURL('https://wa.me/' + phone + '?text=' + encodeURIComponent(message));
}
