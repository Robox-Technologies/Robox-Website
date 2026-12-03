import { type Dispatch, type SetStateAction } from 'react'
import Button from '@/components/button'

export default function AddToCartButton({
    setIsOpen,
    label = 'Add to Cart',
    ...props
}: {
    setIsOpen: Dispatch<SetStateAction<boolean>>
    /** "Pre-order" for a pre-order, so the button says what buying it means. */
    label?: string
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <Button
            className="bg-red text-primary w-50 rounded-full! p-1.5 text-lg leading-[1.5]"
            onClick={() => setIsOpen(true)}
            {...props}
        >
            {label}
        </Button>
    )
}
