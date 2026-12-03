import Button from '@/components/button'

export default function AddToCartButton({
    label = 'Add to Cart',
    ...props
}: {
    /** "Pre-order" for a pre-order, so the button says what buying it means. */
    label?: string
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <Button
            className="bg-red text-primary w-50 rounded-full! p-1.5 text-lg leading-[1.5]"
            {...props}
        >
            {label}
        </Button>
    )
}
