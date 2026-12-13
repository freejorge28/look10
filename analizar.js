const MODELO = "gemini-2.0-flash";

const PROMPT_FACIAL = `Eres un analista de estructura facial. Analiza la foto del rostro de la persona.

Responde ÚNICAMENTE con un JSON válido que tenga exactamente esta estructura:

{
  "puntuacion": 4.1,
  "rango": "3.9-4.3",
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
    "lengua": "Instrucciones exactas de dónde y cómo colocar la lengua, con qué presión",
    "presion": "Dónde exactamente aplicar presión y de qué forma",
    "masticacion": "Qué zona de la mandíbula activar, intensidad y frecuencia",
    "postura": "Indicaciones de postura de cabeza y cuello"
  },
  "nota": "Una frase sobre la calidad de la foto"
}

Sé directo y específico. No uses lenguaje motivacional. Si la foto no es buena, dilo en la nota.`;

async function preguntar(parts) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY
    },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.4
      }
    })
  });

  const data = await r.json();

  if (!r.ok) {
    console.error(JSON.stringify(data, null, 2));
    throw new Error(data?.error?.message || "El servicio de IA respondió " + r.status);
  }

  const texto = (data.candidates?.[0]?.content?.parts || [])
    .map(p => p.text || "")
    .join("")
    .trim();

  if (!texto) throw new Error("La IA no devolvió texto");

  try {
    return JSON.parse(texto);
  } catch (e) {
    console.error("Respuesta no es JSON válido:", texto);
    throw new Error("La respuesta de la IA no tiene el formato correcto");
  }
}

export function GET() {
  return Response.json({
    version: "facial-v2",
    clave: Boolean(process.env.GEMINI_API_KEY),
    modelo: MODELO
  });
}

export async function POST(request) {
  try {
    const buffer = Buffer.from(await request.arrayBuffer());

    if (!buffer.length) {
      return Response.json({ error: "No se recibió ninguna imagen" }, { status: 400 });
    }

    if (buffer.length > 4_500_000) {
      return Response.json({ error: "La imagen es demasiado grande" }, { status: 400 });
    }

    const base64 = buffer.toString("base64");

    const resultado = await preguntar([
      { text: PROMPT_FACIAL },
      {
        inline_data: {
          mime_type: "image/jpeg",
          data: base64
        }
      }
    ]);

    return Response.json(resultado);

  } catch (e) {
    console.error(e);
    return Response.json({
      error: e.message || "No se pudo analizar la foto"
    }, { status: 502 });
  }
}
