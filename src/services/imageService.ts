// @ts-ignore
// Declare puter globally as it is injected via script tag
declare const puter: any;

export async function generateAndCacheImage(prompt: string, cacheKey: string): Promise<string> {
    try {
        // 1. Verificar no Cache (Puter KV ou LocalStorage)
        // Tentamos usar o puter.kv (banco de dados/cache do Puter)
        const cachedBase64 = await puter.kv.get(cacheKey);
        if (cachedBase64) {
            console.log("Imagem carregada do cache (Puter KV)!");
            return cachedBase64;
        }

        // 2. Gerar nova imagem se não tiver no cache
        console.log("Gerando nova imagem com Puter.js...");
        const imageElement = await puter.ai.txt2img(prompt);
        
        // imageElement é um HTMLImageElement. Precisamos converter para base64 para salvar no KV
        const base64 = await convertImageToBase64(imageElement);
        
        // 3. Salvar no cache para usar na próxima vez
        await puter.kv.set(cacheKey, base64);
        console.log("Nova imagem salva no cache (Puter KV)!");
        
        return base64;
    } catch (error) {
        console.error("Erro ao gerar/carregar imagem:", error);
        throw error;
    }
}

function convertImageToBase64(img: HTMLImageElement): Promise<string> {
    return new Promise((resolve, reject) => {
        // Se a imagem já carregou
        if (img.complete) {
            process();
        } else {
            img.onload = process;
            img.onerror = reject;
        }

        function process() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width || 512;
            canvas.height = img.height || 512;
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject(new Error("Não foi possível criar contexto 2D"));
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        }
    });
}
