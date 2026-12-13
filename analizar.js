const MODELO = "gemini-3.5-flash-lite";

const PROMPT_FACIAL = `Eres un analista de estructura facial. Analiza la foto del rostro de la persona.

Responde ÚNICAMENTE en JSON con esta estructura exacta:

{
  "puntuacion": número entre 0 y 8 (donde 4 es el promedio),
  "rango": "ejemplo 3.8-4.2",
  "desglose": {
    "armonia": "comentario breve",
    "ojos": "comentario breve",
    "mandibula_menton": "comentario breve",
    "pomulos": "comentario breve",
    "tejido_blando": "comentario breve",
    "simetria": "comentario breve"
  },
  "puntos_fuertes": ["punto 1", "punto 2"],
  "puntos_debiles": ["punto 1", "punto 2"],
  "indicaciones": {
    "lengua": "Instrucciones exactas y detalladas de dónde y cómo colocar la lengua, con qué presión y durante cuánto tiempo",
    "presion": "Dónde exactamente aplicar presión (con lengua o dedos) y de qué forma",
    "masticacion": "Qué zona de la mandíbula activar, con qué lado, intensidad y frecuencia",
    "postura": "Indicaciones de postura de cabeza y cuello"
  },
  "nota": "Una frase sobre la calidad de la foto o limitaciones del análisis"
}

Sé directo, específico y localizado en las indicaciones (ejemplo: “coloca la punta de la lengua justo detrás de los dientes frontales superiores y presiona hacia arriba…”).
No uses lenguaje motivacional. No inventes cambios. Si la foto no es frontal o tiene mala luz, dilo en la nota.`;

const CHAT = `Eres un asistente de análisis facial y desarrollo de estructura. Responde en español, breve y claro (máximo 6 frases). 
Da indicaciones técnicas sobre postura de lengua, masticación y presión. 
No des consejos médicos. Si la persona menciona dolor intenso, molestias fuertes o quiere resultados extremos, recomienda consultar a un profesional. 
Responde solo JSON: {"comentario":"texto"}.`;

async function preguntar(parts) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({ 
      contents: [{ parts }], 
      generationConfig: { responseMimeType: "application/json" } 
    })
  });
  const data = await r.json();
  if (!r.ok) {
    console.error(data);
    throw new Error("El servicio de IA respondió " + r.status);
  }
  const texto = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("");
  if (!texto) throw new Error("La IA no dio respuesta");
  try {
    return JSON.parse(texto);
  } catch {
    return { comentario: texto };
  }
}

export function GET() {
  return Response.json({ 
    version: "facial-analysis", 
    clave: Boolean(process.env.GEMINI_API_KEY), 
    modelo: MODELO 
  });
}

const foto64 = data => ({ inline_data: { mime_type: "image/jpeg", data } });

export async function POST(request) {
  const cuerpo = Buffer.from(await request.arrayBuffer());
  if (!cuerpo.length || cuerpo.length > 4_000_000) {
    return Response.json({ error: "Foto vacía o demasiado grande" }, { status: 400 });
  }

  try {
    if (request.headers.get("content-type") === "application/json") {
      const { chat } = JSON.parse(cuerpo.toString());
      if (chat) {
        return Response.json(await preguntar([
          { text: CHAT + "\nConversación:\n" + JSON.stringify(chat.slice(-10)) }
        ]));
      }
    }

    // Análisis de foto facial
    return Response.json(await preguntar([
      { text: PROMPT_FACIAL },
      foto64(cuerpo.toString("base64"))
    ]));

  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message || "La IA no pudo responder" }, { status: 502 });
  }
}
