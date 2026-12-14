import { UserButton } from "@clerk/clerk-react";
import { Link } from "react-router-dom";
import { clerkAppearance } from "@/lib/clerk-theme";

const Header = () => {
	return (
		<div className='flex items-center justify-between'>
			<div className='flex items-center gap-3 mb-8'>
				<Link to='/' className='rounded-lg'>
					<img src='/vibra-white.png' className='size-10 text-black' />
				</Link>
				<div>
					<h1 className='text-3xl font-bold'>Music Manager</h1>
					<p className='text-vibra-secondary mt-1'>Manage your music catalog</p>
				</div>
			</div>
			<UserButton
			appearance={clerkAppearance}
			/>
		</div>
	);
};
export default Header;