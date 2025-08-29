export interface Card {
    id: string;
    name: string;
    oracle_text: string;
    image_uris?: {
        normal: string;
        art_crop: string;
    };
}

export interface GameState {
    score: number; // can be 0.5 increments
    timeLeft: number;
    isGameActive: boolean;
    currentCard?: Card;
    showAnswer: boolean;
    isCorrect: boolean;
    artRevealed: boolean;
    choices: string[];
}
