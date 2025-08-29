import type { Card } from '@/types/card'

export async function getRandomCard(): Promise<Card> {
    const response = await fetch('https://api.scryfall.com/cards/random?q=is:booster')
    const data = await response.json()
    return data
}

export async function getRandomCardNames(exclude: string, count: number): Promise<string[]> {
    const names = new Set<string>()
    while (names.size < count) {
        const card = await getRandomCard()
        if (card.name !== exclude) {
            names.add(card.name)
        }
    }
    return Array.from(names)
}

export function processCardText(card: Card): string {
    const regex = new RegExp(card.name, 'gi')
    return card.oracle_text.replace(regex, 'THIS CARD')
}
