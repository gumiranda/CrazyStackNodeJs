import { fakePhotoEntity } from "@/slices/photo/entities/PhotoEntity.spec";
import { PhotoEntity } from "@/slices/photo/entities";
import {
  AddPhotoRepository,
  LoadPhotoRepository,
} from "@/slices/photo/repositories/contracts";
import { ConflictError } from "@/application/errors";
import MockDate from "mockdate";

import { mock, MockProxy } from "jest-mock-extended";
import { addPhoto } from "./AddPhoto";

describe("addPhoto", () => {
  let testInstance: any;
  let addPhotoRepository: MockProxy<AddPhotoRepository & LoadPhotoRepository>;
  beforeAll(async () => {
    MockDate.set(new Date());
    addPhotoRepository = mock();
    addPhotoRepository.addPhoto.mockResolvedValue(fakePhotoEntity);
    addPhotoRepository.loadPhoto.mockResolvedValue(null);
  });
  beforeEach(() => {
    testInstance = addPhoto(addPhotoRepository);
  });
  afterAll(async () => {
    MockDate.reset();
  });
  it("should call addPhoto of AddPhotoRepository with correct values", async () => {
    await testInstance(fakePhotoEntity);
    expect(addPhotoRepository.addPhoto).toHaveBeenCalledWith(
      new PhotoEntity(fakePhotoEntity)
    );
    expect(addPhotoRepository.addPhoto).toHaveBeenCalledTimes(1);
  });
  it("should return a new photo created when addPhotoRepository insert it", async () => {
    const photo = await testInstance(fakePhotoEntity);
    expect(photo).toEqual(fakePhotoEntity);
  });
  it("should refuse a file that already has a record, whoever owns it", async () => {
    addPhotoRepository.loadPhoto.mockResolvedValueOnce(fakePhotoEntity as any);
    await expect(testInstance(fakePhotoEntity)).rejects.toThrow(ConflictError);
    expect(addPhotoRepository.loadPhoto).toHaveBeenCalledWith({
      fields: { key: fakePhotoEntity.key },
      options: {},
    });
    expect(addPhotoRepository.addPhoto).not.toHaveBeenCalled();
  });
  it("should return null a new photo created when addPhotoRepository insert it", async () => {
    addPhotoRepository.addPhoto.mockResolvedValue(null);
    const photo = await testInstance(fakePhotoEntity);
    expect(photo).toBeNull();
  });
  it("should rethrow if addPhoto of AddPhotoRepository throws", async () => {
    addPhotoRepository.addPhoto.mockRejectedValueOnce(new Error("any_error"));
    await expect(testInstance(fakePhotoEntity)).rejects.toThrowError("any_error");
  });
});
