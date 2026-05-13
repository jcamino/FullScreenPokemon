import { expect } from "chai";
import * as sinon from "sinon";

import { stubBlankGame } from "../fakes.test";
import { Direction } from "./Constants";
import { IPlayer, IThing } from "./Things";

describe("Inputs", () => {
    describe("keyDownA", () => {
        it("activates an activatable solid when it's bordering the player", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const player = fsp.things.add<IPlayer>("Player");
            const solid = fsp.things.add("FenceWide");
            const activate = solid.activate = sinon.spy();

            fsp.actions.animateCharacterSetDirection(player, Direction.Top);
            fsp.physics.setMidXObj(player, solid);
            fsp.physics.setTop(player, solid.bottom);
            player.bordering[player.direction] = solid;

            // Act
            fsp.inputs.keyDownA(player);

            // Assert
            expect(activate).to.have.been.calledWithExactly(player, solid);
        });

        it("does not activate an activatable solid when it's not bordering the player", (): void => {
            // Arrange
            const { fsp } = stubBlankGame();
            const player = fsp.things.add<IPlayer>("Player");
            const solid = fsp.things.add("FenceWide");
            const activate = solid.activate = sinon.spy();

            fsp.actions.animateCharacterSetDirection(player, Direction.Top);
            fsp.physics.setMidXObj(player, solid);
            fsp.physics.setTop(player, solid.bottom + player.height);

            // Act
            fsp.inputs.keyDownA(player);

            // Assert
            expect(activate.callCount).to.be.equal(0);
        });
    });

    // Regression: keyDownMute used to call `setMuted(getMuted())`, which re-applied
    // the current state instead of toggling. Pressing the mute key did nothing.
    describe("keyDownMute", () => {
        it("toggles the muted state of the audio player", async (): Promise<void> => {
            // Arrange
            const { fsp } = stubBlankGame();
            const player = fsp.things.add<IPlayer>("Player");
            const setMuted = sinon.stub(fsp.audioPlayer, "setMuted").resolves();
            sinon.stub(fsp.audioPlayer, "getMuted").returns(false);

            // Act
            await fsp.inputs.keyDownMute(player);

            // Assert
            expect(setMuted).to.have.been.calledWith(true);
        });

        it("toggles back to unmuted when the audio player is currently muted", async (): Promise<void> => {
            // Arrange
            const { fsp } = stubBlankGame();
            const player = fsp.things.add<IPlayer>("Player");
            const setMuted = sinon.stub(fsp.audioPlayer, "setMuted").resolves();
            sinon.stub(fsp.audioPlayer, "getMuted").returns(true);

            // Act
            await fsp.inputs.keyDownMute(player);

            // Assert
            expect(setMuted).to.have.been.calledWith(false);
        });
    });

    // Regression: keyUpUp and keyUpDown hard-coded the magic indices 0 and 2 to
    // clear the corresponding direction keys. Use the Direction enum so the
    // intent matches the rest of the file and survives any future enum reorder.
    describe("keyUpUp", () => {
        it("clears the up direction in the player's keys", (): void => {
            // Arrange
            const { fsp, player } = stubBlankGame();
            player.keys[Direction.Top] = true;

            // Act
            fsp.inputs.keyUpUp(player);

            // Assert
            expect(player.keys[Direction.Top]).to.equal(false);
        });
    });

    describe("keyUpDown", () => {
        it("clears the down direction in the player's keys", (): void => {
            // Arrange
            const { fsp, player } = stubBlankGame();
            player.keys[Direction.Bottom] = true;

            // Act
            fsp.inputs.keyUpDown(player);

            // Assert
            expect(player.keys[Direction.Bottom]).to.equal(false);
        });
    });
});
