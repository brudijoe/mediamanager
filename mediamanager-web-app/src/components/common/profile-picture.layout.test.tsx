import "@/index.css";
import { render, screen } from "@testing-library/react";
import { User } from "lucide-react";
import { describe, expect } from "vitest";
import { storedImagesHandler } from "@/testing/msw/images";
import { test as it } from "@/testing/msw/test";
import { ProfilePicture } from "./profile-picture";

describe("ProfilePicture layout", () => {
    it("shows the chosen part of the picture", async ({ worker }) => {
        worker.use(storedImagesHandler);
        render(<ProfilePicture imageFile="members/a.jpg" name="ChaeWon" placeholderIcon={User} focus={{ x: 50, y: 10 }} />);

        const picture = await screen.findByRole("img", { name: "Picture of ChaeWon" });

        expect(getComputedStyle(picture).objectPosition).toBe("50% 10%");
    });
});
