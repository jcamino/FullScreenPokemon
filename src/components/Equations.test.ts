import { expect } from "chai";
import * as sinon from "sinon";

import { stubBlankGame } from "../fakes.test";
import { IPokemon } from "./Battles";
import { IBattleBall } from "./constants/Items";
import { IPokemonEvolution, IPokemonEvolutionByLevel } from "./constants/Pokemon";

const makeBall = (overrides: Partial<IBattleBall>): IBattleBall => ({
    category: "Pokeball",
    name: "Test Ball".split(""),
    price: 0,
    probabilityMax: 255,
    rate: 1,
    type: "Great",
    ...overrides,
} as IBattleBall);

describe("Equations", () => {
    describe("levelup", () => {
        it("evolves a Pokemon at exactly its level requirement", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const pokemonTitle: string[] = "CHARMANDER".split("");
            const evolutions: IPokemonEvolution[] = fsp.constants.pokemon.byName[pokemonTitle.join("")].evolutions!;
            const pokemonLevel: number = (evolutions[0].requirements[0] as IPokemonEvolutionByLevel).level - 1;

            // Act
            const pokemon: IPokemon = fsp.equations.newPokemon({
                level: pokemonLevel,
                title: pokemonTitle,
            });
            fsp.experience.levelup(pokemon);

            // Assert
            expect(pokemon.title.toString()).to.be.equal("CHARMELEON".split("").toString());
        });

        it("evolves a Pokemon that exceeds its level requirement", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const pokemonTitle: string[] = "CHARMANDER".split("");
            const evolutions: IPokemonEvolution[] = fsp.constants.pokemon.byName[pokemonTitle.join("")].evolutions!;
            const pokemonLevel: number = (evolutions[0].requirements[0] as IPokemonEvolutionByLevel).level + 1;

            // Act
            const pokemon: IPokemon = fsp.equations.newPokemon({
                level: pokemonLevel,
                title: pokemonTitle,
            });
            fsp.experience.levelup(pokemon);

            // Assert
            expect(pokemon.title.toString()).to.be.equal("CHARMELEON".split("").toString());
        });

        it("does not evolve a Pokemon that has not yet reached its level requirement", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const pokemonTitle: string[] = "CHARMANDER".split("");
            const evolutions: IPokemonEvolution[] = fsp.constants.pokemon.byName[pokemonTitle.join("")].evolutions!;
            const pokemonLevel: number = (evolutions[0].requirements[0] as IPokemonEvolutionByLevel).level - 2;

            // Act
            const pokemon: IPokemon = fsp.equations.newPokemon({
                level: pokemonLevel,
                title: pokemonTitle,
            });
            fsp.experience.levelup(pokemon);

            // Assert
            expect(pokemon.title.toString()).to.be.equal("CHARMANDER".split("").toString());
        });
    });

    describe("newPokemon", () => {
        const pokemonTitle: string[] = "CHARMANDER".split("");

        it("gives a new Pokemon a provided item", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const chosenItem = "Potion".split("");

            // Act
            const pokemon = fsp.equations.newPokemon({
                level: 1,
                title: pokemonTitle,
                item: chosenItem,
            });

            // Assert
            expect(pokemon.item).to.deep.equal(chosenItem);
        });
    });

    describe("canCatchPokemon", () => {
        const pokemonTitle: string[] = "CHARMANDER".split("");

        it("always catches the Pokemon when a Master ball is used", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const pokemon: IPokemon = fsp.equations.newPokemon({ level: 5, title: pokemonTitle });

            // Act
            const caught: boolean = fsp.equations.canCatchPokemon(pokemon, makeBall({ type: "Master" }));

            // Assert
            expect(caught).to.equal(true);
        });

        // Regression: the catch formula was `(HPmax * 255 * 4) | 0 / (HPcur * rate) | 0`,
        // which parses as `A | (0/B) | 0` because `/` binds tighter than `|`. That
        // collapses to A unchanged, so f saturated at 255 (clamped) and `f > m` was
        // effectively always true. With proper parentheses, f scales with HP and rate.
        it("returns false when f is below the random catch threshold (full HP, high ball rate)", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const pokemon: IPokemon = fsp.equations.newPokemon({ level: 5, title: pokemonTitle });
            // With full HP (normal == current) and rate=255, f = (255 * 4) / 255 = 4.
            const ball: IBattleBall = makeBall({ rate: 255, probabilityMax: 255 });
            const randomInt = sinon.stub(fsp.numberMaker, "randomInt");
            randomInt.onCall(0).returns(0);    // n: passes step 4 (catchRate undefined for this Pokemon)
            randomInt.onCall(1).returns(100);  // m: well above f=4

            // Act
            const caught: boolean = fsp.equations.canCatchPokemon(pokemon, ball);

            // Assert
            expect(caught).to.equal(false);
        });

        it("returns true when the clamped f exceeds the random catch threshold", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const pokemon: IPokemon = fsp.equations.newPokemon({ level: 5, title: pokemonTitle });
            // With a low ball rate the unclamped f explodes, so f saturates at 255.
            const ball: IBattleBall = makeBall({ rate: 1, probabilityMax: 255 });
            const randomInt = sinon.stub(fsp.numberMaker, "randomInt");
            randomInt.onCall(0).returns(0);    // n
            randomInt.onCall(1).returns(100);  // m: below clamped f=255

            // Act
            const caught: boolean = fsp.equations.canCatchPokemon(pokemon, ball);

            // Assert
            expect(caught).to.equal(true);
        });
    });

    describe("numBallShakes", () => {
        const pokemonTitle: string[] = "CHARMANDER".split("");

        it("returns 3 when the catch rate * 100 / ball rate is >= 256", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const pokemon: IPokemon = fsp.equations.newPokemon({ level: 5, title: pokemonTitle });
            // Force a high d by stamping a catch rate and using a small ball rate.
            fsp.constants.pokemon.byName[pokemonTitle.join("")].catchRate = 255;
            const ball: IBattleBall = makeBall({ rate: 1 });

            // Act
            const shakes: number = fsp.equations.numBallShakes(pokemon, ball);

            // Assert
            expect(shakes).to.equal(3);
        });

        // Regression: numBallShakes had the same bitwise precedence bug, plus the
        // denominator used HPmax (`health.normal`) instead of HPcurrent. After the
        // fix, f scales with current HP — a Pokemon at low HP catches in more shakes.
        it("shakes more times when the Pokemon's current HP is lower", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const fullHealth: IPokemon = fsp.equations.newPokemon({ level: 5, title: pokemonTitle });
            const lowHealth: IPokemon = fsp.equations.newPokemon({ level: 5, title: pokemonTitle });
            lowHealth.statistics.health.current = 1;
            // Choose a catch rate and ball rate where d * f / 255 lands in a finite range.
            fsp.constants.pokemon.byName[pokemonTitle.join("")].catchRate = 100;
            const ball: IBattleBall = makeBall({ rate: 200 });

            // Act
            const fullShakes: number = fsp.equations.numBallShakes(fullHealth, ball);
            const lowShakes: number = fsp.equations.numBallShakes(lowHealth, ball);

            // Assert
            expect(lowShakes).to.be.greaterThan(fullShakes);
        });
    });
});
