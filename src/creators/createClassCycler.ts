import { ClassCyclr } from "classcyclr";

import { FullScreenPokemon } from "../FullScreenPokemon";

export const createClassCycler = (fsp: FullScreenPokemon) =>
    new ClassCyclr({
        classAdd: (thing, className) => fsp.graphics.addClass(thing as any, className),
        classRemove: (thing, className) => fsp.graphics.removeClass(thing as any, className),
        timeHandler: fsp.timeHandler,
    });
