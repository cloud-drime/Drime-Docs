import {deferred} from '../../shell/deferred';

export const ColorPicker = deferred(() => import('../../shell/color/color-picker').then(module => module.ColorPicker), () => <div className="h-[266px] w-[264px]" />);
