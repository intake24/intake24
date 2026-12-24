import type { RequestHandler } from 'express';

import { initServer } from '@ts-rest/express';
import multer from 'multer';

import { NotFoundError, ValidationError } from '@intake24/api/http/errors';
import { permission } from '@intake24/api/http/middleware';
import ioc from '@intake24/api/ioc';
import { contract } from '@intake24/common/contracts';
import { imageMulterFile } from '@intake24/common/types/http/admin';

// Multer's typing expects string-only `req.query`, which conflicts with the contract's coerced boolean query
type AnyRequestHandler = RequestHandler<any, any, any, any>;

function parseImageFile(file: unknown, path: string) {
  const res = imageMulterFile.safeParse(file);
  if (!res.success) {
    throw ValidationError.from({
      path,
      i18n: { type: 'file._' },
    });
  }

  return res.data;
}

export function drinkScale() {
  const upload = multer({ dest: ioc.cradle.fsConfig.local.uploads });

  return initServer().router(contract.admin.images.drinkScale, {
    browse: {
      middleware: [
        permission('drinkware-sets:browse'),
      ],
      handler: async ({ params: { drinkwareSetId }, req }) => {
        const scales = await req.scope.cradle.drinkwareSetService.getDrinkScales(drinkwareSetId);

        return { status: 200, body: scales };
      },
    },
    destroyAll: {
      middleware: [
        permission('drinkware-sets:delete'),
      ],
      handler: async ({ params: { drinkwareSetId }, req }) => {
        await req.scope.cradle.drinkwareSetService.destroyAllDrinkScales(drinkwareSetId);

        return { status: 204, body: undefined };
      },
    },
    read: {
      middleware: [
        permission('drinkware-sets:read'),
      ],
      handler: async ({ params: { drinkwareSetId, choiceId }, req }) => {
        const scale = await req.scope.cradle.drinkwareSetService.getDrinkScale(drinkwareSetId, choiceId);

        return { status: 200, body: scale };
      },
    },
    destroy: {
      middleware: [
        permission('drinkware-sets:delete'),
      ],
      handler: async ({ params: { drinkwareSetId, choiceId }, req }) => {
        const destroyed = await req.scope.cradle.drinkwareSetService.destroyDrinkScale(drinkwareSetId, choiceId);
        if (destroyed === 0n)
          throw new NotFoundError(`Drinkware set ${drinkwareSetId} has no drink scale for object ${choiceId}`);

        return { status: 204, body: undefined };
      },
    },
    storeV1: {
      middleware: [
        permission('drinkware-sets:create'),
        upload.fields([
          { name: 'baseImage', maxCount: 1 },
          { name: 'overlayImage', maxCount: 1 },
        ]) as AnyRequestHandler,
      ],
      handler: async ({ body, files, query: { updateOnConflict }, params: { drinkwareSetId, choiceId }, req }) => {
        const { drinkwareSetService, user: { userId } } = req.scope.cradle;
        const fields = files as Record<string, Express.Multer.File[]> | undefined;

        const baseImage = parseImageFile(fields?.baseImage?.[0], 'baseImage');
        const overlayImage = parseImageFile(fields?.overlayImage?.[0], 'overlayImage');

        await drinkwareSetService.createDrinkScaleV1(
          drinkwareSetId,
          choiceId,
          userId,
          baseImage,
          overlayImage,
          body.label,
          body.width,
          body.height,
          body.fullLevel,
          body.emptyLevel,
          body.volumeSamples,
          updateOnConflict,
        );

        const scale = await drinkwareSetService.getDrinkScaleV1(drinkwareSetId, choiceId);
        if (!scale)
          throw new NotFoundError();

        return { status: 201, body: scale };
      },
    },
    storeV2: {
      middleware: [
        permission('drinkware-sets:create'),
        upload.single('image') as AnyRequestHandler,
      ],
      handler: async ({ body, file, query: { updateOnConflict }, params: { drinkwareSetId, choiceId }, req }) => {
        const { drinkwareSetService, user: { userId } } = req.scope.cradle;

        const image = parseImageFile(file, 'image');

        await drinkwareSetService.createDrinkScaleV2(
          drinkwareSetId,
          choiceId,
          userId,
          image,
          body.label,
          body.outlineCoordinates,
          body.volumeSamples,
          body.volumeMethod,
          updateOnConflict,
        );

        const scale = await drinkwareSetService.getDrinkScaleV2(drinkwareSetId, choiceId);
        if (!scale)
          throw new NotFoundError();

        return { status: 201, body: scale };
      },
    },
  });
}
