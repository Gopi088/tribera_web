// Use only for visible editorial text, never metadata, addresses or customer quotations.
export const hasBrandMention = (text = '') => /(?<![\w@/])tribera\b(?!™|\.[a-z])/i.test(text);
export const markFirstBrandMention = (text = '') => text.replace(/(?<![\w@/])tribera\b(?!™|\.[a-z])/i, '$&™');
