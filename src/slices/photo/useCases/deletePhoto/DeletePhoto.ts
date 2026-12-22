import { DeletePhotoRepository, LoadPhotoRepository } from "@/slices/photo/repositories";
import { PhotoData } from "@/slices/photo/entities";
import { Query } from "@/application/types";
import { UploadProvider } from "@/application/infra/storage/contracts/UploadProvider";

export type DeletePhoto = (query: Query) => Promise<PhotoData | null>;
export type DeletePhotoSignature = (
  photoRepository: DeletePhotoRepository & LoadPhotoRepository,
  uploadPhotoProvider: UploadProvider
) => DeletePhoto;
export const deletePhoto: DeletePhotoSignature =
  (
    photoRepository: DeletePhotoRepository & LoadPhotoRepository,
    uploadPhotoProvider: UploadProvider
  ) =>
  async (query: Query) => {
    const { _id, createdById } = query?.fields ?? {};
    if (!_id || !createdById) return null;
    const ownedPhoto: Query = { fields: { _id, createdById }, options: {} };
    const photo = await photoRepository.loadPhoto(ownedPhoto);
    if (!photo) return null;
    // The file goes first: if the storage fails, the record stays and the user can retry.
    // Deleting a missing object is a no-op on the storage, so the retry is safe.
    if (photo.key) await uploadPhotoProvider.delete({ fileName: photo.key });
    return photoRepository.deletePhoto(ownedPhoto);
  };
