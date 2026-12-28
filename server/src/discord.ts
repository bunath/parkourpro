// Notifications Discord (webhook) pour les demandes d'acces.
// L'envoi ne bloque jamais la requete : un echec est seulement journalise.

export interface AccessRequestNotification {
  ref: string;
  fullname: string;
  email: string;
  username: string;
  reason: string;
  date: string;
}

export interface DiscordWebhookPayload {
  embeds: Array<{
    title: string;
    color: number;
    fields: Array<{ name: string; value: string; inline?: boolean }>;
    timestamp: string;
  }>;
}

// Message envoye au webhook pour une demande d'acces.
// Fonction pure : le contenu est construit ici, l'envoi est dans notifyAccessRequest.
export function buildAccessRequestMessage(
  request: AccessRequestNotification,
): DiscordWebhookPayload {
  return {
    embeds: [
      {
        title: "Nouvelle demande d'acces : Parkour Pro",
        color: 0x5865f2,
        fields: [
          { name: "Reference", value: request.ref, inline: true },
          { name: "Nom complet", value: request.fullname, inline: true },
          { name: "E-mail", value: request.email },
          { name: "Nom d'utilisateur souhaite", value: request.username, inline: true },
          { name: "Motif", value: request.reason },
          { name: "Date", value: request.date, inline: true },
        ],
        timestamp: request.date,
      },
    ],
  };
}

// Envoie la notification au webhook Discord.
// Renvoie true si Discord a accepte le message, false sinon.
// Ne leve jamais d'exception : sans URL configuree, ou si l'appel echoue,
// un avertissement est journalise et l'appelant continue normalement.
export async function notifyAccessRequest(
  webhookUrl: string | undefined,
  request: AccessRequestNotification,
): Promise<boolean> {
  if (!webhookUrl) {
    console.warn("DISCORD_WEBHOOK_URL non definie : demande d'acces non notifiee sur Discord.");
    return false;
  }
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildAccessRequestMessage(request)),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.warn(
        `Notification Discord echouee (HTTP ${response.status}) pour la demande ${request.ref}.`,
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn(`Notification Discord impossible pour la demande ${request.ref} :`, error);
    return false;
  }
}
