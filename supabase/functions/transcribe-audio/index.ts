import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { requireUser } from "../_shared/auth.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders(req) });
  }
  if (req.method !== "POST") {
    return jsonResponse(req, { success: false, error: "Method not allowed" }, 405);
  }

  try {
    const auth = await requireUser(req);
    if (!auth) {
      return jsonResponse(req, { success: false, error: "Unauthorized" }, 401);
    }
    const { user, admin: supabase } = auth;

    const { audio_id } = await req.json();

    if (!audio_id || typeof audio_id !== "string") {
      return jsonResponse(req, { success: false, error: "Missing audio_id" }, 400);
    }

    // Vérifie que l'enregistrement appartient à l'utilisateur authentifié et
    // utilise le storage_path stocké en base (jamais celui fourni par le client).
    const { data: audioRecord, error: fetchError } = await supabase
      .from("questionnaire_audio")
      .select("id, storage_path")
      .eq("id", audio_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchError || !audioRecord) {
      return jsonResponse(req, { success: false, error: "Audio not found" }, 404);
    }

    const { data: audioFile, error: downloadError } = await supabase.storage
      .from("questionnaire-media")
      .download(audioRecord.storage_path);

    if (downloadError || !audioFile) {
      console.error("Storage download failed for audio", audio_id);
      throw new Error("Failed to download audio file");
    }

    const openaiApiKey = Deno.env.get("OPENAI_API_KEY");

    if (!openaiApiKey) {
      console.warn("OPENAI_API_KEY not configured, using mock transcription");

      const mockTranscription =
        "Transcription automatique non disponible. Veuillez configurer OPENAI_API_KEY pour activer cette fonctionnalité.";

      const { error: updateError } = await supabase
        .from("questionnaire_audio")
        .update({
          transcription: mockTranscription,
          transcription_status: "completed",
        })
        .eq("id", audio_id);

      if (updateError) {
        throw new Error("Failed to update transcription");
      }

      return jsonResponse(req, {
        success: true,
        transcription: mockTranscription,
        mock: true,
      });
    }

    const formData = new FormData();
    formData.append("file", audioFile, "audio.webm");
    formData.append("model", "whisper-1");
    formData.append("language", "fr");
    formData.append(
      "prompt",
      "Il s'agit d'un commentaire d'expertise maritime contenant des termes techniques nautiques.",
    );

    const whisperResponse = await fetch(
      "https://api.openai.com/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${openaiApiKey}`,
        },
        body: formData,
      },
    );

    if (!whisperResponse.ok) {
      // Ne pas renvoyer le corps d'erreur amont au client (fuite d'infos).
      console.error("OpenAI Whisper error, status:", whisperResponse.status);
      throw new Error("Transcription service error");
    }

    const result = await whisperResponse.json();
    const transcription = result.text || "";

    const { error: updateError } = await supabase
      .from("questionnaire_audio")
      .update({
        transcription,
        transcription_status: "completed",
      })
      .eq("id", audio_id);

    if (updateError) {
      throw new Error("Failed to update transcription");
    }

    return jsonResponse(req, { success: true, transcription });
  } catch (error) {
    console.error("Error in transcribe-audio:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return jsonResponse(req, { success: false, error: message }, 500);
  }
});
