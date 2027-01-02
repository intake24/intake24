import type { Ref } from 'vue';

import type { ImageMapResponse } from '@intake24/common/types/http';

import { chunk } from 'lodash-es';
import { computed, ref } from 'vue';

export type UseImageMapProps = {
  imageMapData: ImageMapResponse;
  index?: number;
};

export function useImageMap(props: UseImageMapProps, width: Ref<number>, labels: () => string[] = () => []) {
  const hoverIndex = ref<number | undefined>(undefined);

  const objects = computed(() =>
    props.imageMapData.objects.map(object => ({
      id: object.id,
      polygon: chunk(
        object.outlineCoordinates.map(coord => coord * width.value),
        2,
      )
        .map(node => node.join(','))
        .join(' '),
    })),
  );

  const label = computed(() => {
    const idx = hoverIndex.value ?? props.index;
    return idx === undefined
      ? undefined
      : labels()[idx];
  });

  return {
    hoverIndex,
    label,
    objects,
  };
}
