import { ConflictError } from "@/application/errors";
import { AddPhotoRepository, LoadPhotoRepository } from "@/slices/photo/repositories";
import { PhotoEntity, PhotoData } from "@/slices/photo/entities";

export type AddPhoto = (data: PhotoData) => Promise<PhotoEntity | null>;
export type AddPhotoSignature = (
  photoRepository: AddPhotoRepository & LoadPhotoRepository
) => AddPhoto;
export const addPhoto: AddPhotoSignature =
  (photoRepository: AddPhotoRepository & LoadPhotoRepository) =>
  async (data: PhotoData) => {
    // Who has a record of the file can read and delete it: a file has only one record
    const existing = await photoRepository.loadPhoto({
      fields: { key: data?.key },
      options: {},
    });
    if (existing) throw new ConflictError();
    return photoRepository.addPhoto(new PhotoEntity(data));
  };
