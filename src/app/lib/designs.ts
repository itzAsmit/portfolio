import algorandId from '../../assets/Designs/Algorand ID Card.png?responsive'
import managementTeamPosts from '../../assets/Designs/Management Team Posts.png?responsive'
import hackinverse1 from '../../assets/Designs/Hackinverse Poster I.png?responsive'
import hackinverse2 from '../../assets/Designs/Hackinverse Poster II.png?responsive'
import managementTeamPoster from '../../assets/Designs/Management Team Poster.png?responsive'

export const designs = [
  { title: 'Algorand ID Cards', image: algorandId.src, srcSet: algorandId.srcSet, thumbnail: algorandId.thumbnail },
  { title: 'Management Team Posts', image: managementTeamPosts.src, srcSet: managementTeamPosts.srcSet, thumbnail: managementTeamPosts.thumbnail },
  { title: 'Hackinverse Poster I', image: hackinverse1.src, srcSet: hackinverse1.srcSet, thumbnail: hackinverse1.thumbnail },
  { title: 'Hackinverse Poster II', image: hackinverse2.src, srcSet: hackinverse2.srcSet, thumbnail: hackinverse2.thumbnail },
  { title: 'Management Team Poster', image: managementTeamPoster.src, srcSet: managementTeamPoster.srcSet, thumbnail: managementTeamPoster.thumbnail },
]
