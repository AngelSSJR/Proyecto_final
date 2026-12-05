import { z } from "zod";

import { ControlScheme } from "../../../generated/prisma/enums.js";

const volumeSchema = z
  .number()
  .int("El volumen debe ser un número entero")
  .min(0, "El volumen no puede ser menor que 0")
  .max(100, "El volumen no puede ser mayor que 100");

const controlSchemeSchema = z.enum([
  ControlScheme.WASD_JKLN,
  ControlScheme.ARROWS_ASDF,
]);

export const updateSettingsSchema = z
  .object({
    controlScheme: controlSchemeSchema.optional(),
    musicVolume: volumeSchema.optional(),
    sfxVolume: volumeSchema.optional(),
    masterVolume: volumeSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Debe incluir al menos una configuración",
  });

export type UpdateSettingsInput = z.infer<
  typeof updateSettingsSchema
>;
