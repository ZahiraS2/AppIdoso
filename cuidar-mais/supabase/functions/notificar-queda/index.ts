// Edge Function acionada por um Database Webhook (INSERT na tabela "quedas").
// Envia uma notificação push (Expo) para todos os responsáveis do idoso.
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const queda = payload.record;

    if (!queda?.idoso_id) {
      return new Response("payload sem registro", { status: 400 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: idoso } = await supabase
      .from("elders")
      .select("name")
      .eq("id", queda.idoso_id)
      .single();

    const { data: responsaveis } = await supabase
      .from("guardians")
      .select("email")
      .eq("elder_id", queda.idoso_id);

    const emails = (responsaveis ?? []).map((r) => String(r.email).toLowerCase());
    if (emails.length === 0) return new Response("sem responsáveis", { status: 200 });

    const { data: tokens } = await supabase
      .from("push_tokens")
      .select("token")
      .in("email", emails);

    if (!tokens || tokens.length === 0) {
      return new Response("nenhum token registrado", { status: 200 });
    }

    const titulo = queda.simulada
      ? "Alerta de queda (SIMULADO)"
      : "⚠️ Possível queda detectada";
    const corpo = `${idoso?.name ?? "O idoso"} pode ter caído. Toque para ver.`;

    const mensagens = tokens.map((t) => ({
      to: t.token,
      title: titulo,
      body: corpo,
      sound: "default",
      priority: "high",
      channelId: "quedas",
      data: { quedaId: queda.id, idosoId: queda.idoso_id },
    }));

    const resposta = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(mensagens),
    });

    return new Response(await resposta.text(), { status: resposta.status });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
