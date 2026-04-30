import { iconDictionary } from '../data/iconDictionary';

// LocalStorage Cache (mantido para compatibilidade, mesmo sem gerar com IA)
export function getSvgFromCache(key: string): string | null {
  return localStorage.getItem(`svg_concept_${key}`);
}

export function saveSvgToCache(key: string, svg: string) {
  localStorage.setItem(`svg_concept_${key}`, svg);
}

export function extractVisualConcepts(text: string, mode: 'class' | 'story') {
    const normalizedText = text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    const concepts: any[] = [];
    const foundKeys = new Set<string>();
    
    // Check words against dictionary
    const words = normalizedText.split(/\s+/).map(w => w.replace(/[^a-z0-9]/g, ''));
    
    for (const word of words) {
        if (word.length < 2) continue;
        
        // Exact match in dictionary
        if (iconDictionary[word] && !foundKeys.has(iconDictionary[word])) {
            const iconName = iconDictionary[word];
            concepts.push({
                label: word.charAt(0).toUpperCase() + word.slice(1),
                iconName
            });
            foundKeys.add(iconName);
            if (concepts.length >= 2) break;
        }
    }

    // Try finding phrases or substrings if we still have room
    if (concepts.length < 2) {
        for (const [key, iconName] of Object.entries(iconDictionary)) {
            if (key.includes(' ') && normalizedText.includes(key) && !foundKeys.has(iconName)) {
                concepts.push({
                    label: key.charAt(0).toUpperCase() + key.slice(1),
                    iconName
                });
                foundKeys.add(iconName);
                if (concepts.length >= 2) break;
            }
        }
    }

    // Generic fallback if everything completely failed and nothing in dictionary
    if (concepts.length === 0) {
        const bigWords = words.filter(w => w.length > 4);
        if (bigWords.length > 0) {
            const fallbackWord = bigWords.sort((a,b) => b.length - a.length)[0];
            concepts.push({
                label: fallbackWord.charAt(0).toUpperCase() + fallbackWord.slice(1),
                iconName: 'LayoutTemplate'
            });
        }
    }

    return concepts;
}
