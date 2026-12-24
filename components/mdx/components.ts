import { createElement, type ComponentProps } from 'react';
import Link from 'next/link';
import { Sidenote } from './Sidenote';
import { Figure } from './Figure';
import { ParamsChart } from './ParamsChart';
import { VarWidget } from '@/components/widgets/VarWidget';
import { DscrWidget } from '@/components/widgets/DscrWidget';
import { SpectrumWidget } from '@/components/widgets/SpectrumWidget';
import { BacktestChart } from '@/components/widgets/var/BacktestChart';
import { KupiecWidget } from '@/components/widgets/var/KupiecWidget';
import { ChristoffersenWidget } from '@/components/widgets/var/ChristoffersenWidget';
import { BaselWidget } from '@/components/widgets/var/BaselWidget';

/** Links inside the site go through next/link, which adds the folder when the site is published under one. */
const a = ({ href = '', ...rest }: ComponentProps<'a'>) => (href.startsWith('/') ? createElement(Link, { href, ...rest }) : createElement('a', { href, ...rest }));

/** Everything an MDX room or note may use. The VaR widgets fetch /data/aegis-var.json only when one mounts. */
export const mdxComponents = { a, Sidenote, Figure, ParamsChart, VarWidget, DscrWidget, SpectrumWidget, BacktestChart, KupiecWidget, ChristoffersenWidget, BaselWidget };
